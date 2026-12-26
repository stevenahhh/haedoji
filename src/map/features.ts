import type { FeatureCollection } from 'geojson'
import type { GeoJSONSource, Map as MapLibre } from 'maplibre-gl'
import { destination, type Point } from '../core/geo'
import { distanceBetween } from '../core/korea'
import type { Estimate } from '../estimate.svelte'
import { distance } from '../format'
import { samePlace, SPOTS, type Place, type Spot } from '../places'
import { inShort } from '../ui/words'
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
  const { place, terrain, delay } = estimate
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
  const lightFrom = (metres: number) => [
    line('light', metres, PATH_M),
    label('light-name', metres, '해 뜨는 방향'),
  ]
  if (delay !== null && delay <= 0) return { type: 'FeatureCollection', features: lightFrom(0) }
  return {
    type: 'FeatureCollection',
    features: [
      line('blocked', 0, ridge.distance),
      ...(delay === null ? [] : lightFrom(ridge.distance)),
      label('ridge', ridge.distance, `${distance(ridge.distance)} 앞,\n해발 ${Math.round(ridge.height)}m`),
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
      })),
      ...others.map((place) => ({ place, type: 'found', name: place.name })),
    ].map(({ place, type, name }) => ({
      type: 'Feature',
      properties: { type, name },
      geometry: { type: 'Point', coordinates: [place.lon, place.lat] },
    })),
  }
}

export const setData = (map: MapLibre, source: string, data: FeatureCollection) =>
  map.getSource<GeoJSONSource>(source)?.setData(data)

/** The nearest Korean name in the tiles that are already here, so no service learns the point. */
export function nameNear(map: MapLibre, point: Point, within = NAME_WITHIN_M): string | null {
  if (!map.getSource(VECTOR_SOURCE)) return null
  const names = map
    .querySourceFeatures(VECTOR_SOURCE, { sourceLayer: 'place' })
    .flatMap(({ properties, geometry }) => {
      const name: string | undefined = properties['name:ko']
      if (!name || geometry.type !== 'Point' || !SETTLEMENTS.includes(properties.class)) return []
      const [lon, lat] = geometry.coordinates
      return { name, away: distanceBetween(point, { lat, lon }) }
    })
    .sort((a, b) => a.away - b.away)
  const nearest =
    names.find(({ away }) => away < within) ??
    names.find(({ name, away }) => away < METROPOLIS_M && METROPOLIS.test(name))
  return nearest ? `${nearest.name} 부근` : null
}
