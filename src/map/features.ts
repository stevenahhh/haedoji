import type { FeatureCollection } from 'geojson'
import type { GeoJSONSource, Map as MapLibre } from 'maplibre-gl'
import { destination, type Point } from '../core/geo'
import { distanceBetween } from '../core/korea'
import type { Estimate } from '../estimate.svelte'
import { distance } from '../format'
import { samePlace, SPOTS, type Place, type Spot } from '../places'
import { inShort, sunriseTime } from '../ui/words'
import { VECTOR_SOURCE } from './style'

const PATH_M = 250_000
const NAME_WITHIN_M = 5_000
/** The map source names no districts inside the largest cities. */
const METROPOLIS_M = 15_000
const METROPOLIS = /(특별|광역)시$/
const SETTLEMENTS = ['city', 'town', 'village', 'island', 'suburb', 'quarter', 'neighbourhood']

export const spotFeatures = (spots: Spot[]): FeatureCollection => ({
  type: 'FeatureCollection',
  features: spots.map((spot) => ({
    type: 'Feature',
    properties: {
      index: SPOTS.findIndex((other) => samePlace(other, spot)),
      name: spot.name,
      kind: spot.kind,
      approximate: spot.approximate ?? false,
    },
    geometry: { type: 'Point', coordinates: [spot.lon, spot.lat] },
  })),
})

export const ridgePoint = ({ place, terrain }: Estimate): Point | null =>
  terrain && destination(place, terrain.azimuth, terrain.horizon.ridge.distance)

/** From the point to the ridge the light is blocked, from there on the Sun is seen. */
export function pathFeatures(estimate: Estimate | null): FeatureCollection {
  if (!estimate?.terrain) return { type: 'FeatureCollection', features: [] }
  const { place, terrain, delay, nearby } = estimate
  const { ridge } = terrain.horizon
  const at = (metres: number) => {
    const { lat, lon } = destination(place, terrain.azimuth, metres)
    return [lon, lat]
  }
  const line = (part: string, from: number, to: number) => ({
    type: 'Feature' as const,
    properties: { part },
    geometry: {
      type: 'LineString' as const,
      coordinates: Array.from({ length: 26 }, (_, i) => at(from + ((to - from) * i) / 25)),
    },
  })
  const label = (part: string, metres: number, name: string) => ({
    type: 'Feature' as const,
    properties: { part, name, slope: terrain.azimuth - 90 },
    geometry: { type: 'Point' as const, coordinates: at(metres) },
  })
  const here = label('here', 0, '')
  const lightFrom = (metres: number) => [
    line('light', metres, PATH_M),
    label('light-name', metres, '해 뜨는 방향'),
  ]
  const ridgeName = `${distance(ridge.distance)} 앞,\n해발 ${Math.round(ridge.height)}m`
  /** The map then shows tens of kilometres, where the ridge lies on the point itself. */
  const showsAround = nearby?.done && nearby.found.length > 0
  if (delay !== null && delay <= 0) return { type: 'FeatureCollection', features: [here, ...lightFrom(0)] }
  return {
    type: 'FeatureCollection',
    features: [
      here,
      line('blocked', 0, ridge.distance),
      ...(delay === null ? [] : lightFrom(ridge.distance)),
      label('ridge', ridge.distance, showsAround ? '' : ridgeName),
    ],
  }
}

export const markFeatures = (
  saved: Place[],
  compared: Estimate[],
  others: Place[],
): FeatureCollection => {
  const isUnmarked = (place: Place) => !compared.some((other) => samePlace(other.place, place))
  return {
    type: 'FeatureCollection',
    features: [
      ...saved.filter(isUnmarked).map((place) => ({ place, type: 'saved', name: place.name })),
      ...compared.map((estimate) => ({
        place: estimate.place,
        type: 'compared',
        name: `${estimate.place.name}\n${inShort(estimate)}`,
        brief: [estimate.place.name, sunriseTime(estimate)].filter(Boolean).join(' '),
      })),
      ...others.map((place) => ({ place, type: 'found', name: place.name })),
    ].map(({ place, type, name, ...rest }) => ({
      type: 'Feature',
      properties: { type, name, brief: name, ...rest, place: JSON.stringify(place) },
      geometry: { type: 'Point', coordinates: [place.lon, place.lat] },
    })),
  }
}

export const setData = (map: MapLibre, source: string, data: FeatureCollection) =>
  map.getSource<GeoJSONSource>(source)?.setData(data)

/** Korean names in the tiles that are already here, nearest first, so no service learns the point. */
function namesAround(map: MapLibre, point: Point): { name: string; away: number }[] {
  if (!map.getSource(VECTOR_SOURCE)) return []
  return map
    .querySourceFeatures(VECTOR_SOURCE, { sourceLayer: 'place' })
    .flatMap(({ properties, geometry }) => {
      const name: string | undefined = properties['name:ko']
      if (!name || geometry.type !== 'Point' || !SETTLEMENTS.includes(properties.class)) return []
      const [lon, lat] = geometry.coordinates
      return { name, away: distanceBetween(point, { lat, lon }) }
    })
    .sort((a, b) => a.away - b.away)
}

export function nameNear(map: MapLibre, point: Point): string | null {
  const names = namesAround(map, point)
  const nearest =
    names.find(({ away }) => away < NAME_WITHIN_M) ??
    names.find(({ name, away }) => away < METROPOLIS_M && METROPOLIS.test(name))
  return nearest ? `${nearest.name} 부근` : null
}

/** Where a point lies, for the voice; a far name comes with its distance. */
export function whereIs(map: MapLibre, point: Point): string {
  const [nearest] = namesAround(map, point)
  if (!nearest) return '이름을 알 수 없는 곳'
  const { name, away } = nearest
  return away < METROPOLIS_M ? `${name} 부근` : `${name}에서 ${distance(away)} 떨어진 곳`
}
