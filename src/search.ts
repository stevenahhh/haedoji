import { inSouthKorea } from './core/korea'
import { getJson } from './core/request'
import type { Place } from './places'

interface PhotonFeature {
  geometry: { coordinates: [number, number] }
  properties: Partial<
    Record<'name' | 'street' | 'housenumber' | 'district' | 'city' | 'county' | 'state', string>
  >
}

interface NominatimResult {
  name: string
  display_name: string
  lat: string
  lon: string
}

/** The sources list a large place once per part, and rows with the same words cannot be told apart. */
const distinct = (places: Place[]) =>
  places.filter(
    ({ name, detail }, i) =>
      places.findIndex((other) => other.name === name && other.detail === detail) === i,
  )

/**
 * Second source for when Photon is down. Its policy forbids searching while people type,
 * so call it only for an explicit request: https://operations.osmfoundation.org/policies/nominatim/
 */
export async function searchOnRequest(query: string, signal: AbortSignal): Promise<Place[]> {
  const params = new URLSearchParams({
    q: query,
    format: 'jsonv2',
    countrycodes: 'kr',
    limit: '10',
    'accept-language': 'ko',
  })
  const results = await getJson<NominatimResult[]>(
    `https://nominatim.openstreetmap.org/search?${params}`,
    signal,
  )
  return distinct(results.flatMap(({ name, display_name, lat, lon }) => {
    const point = { lat: Number(lat), lon: Number(lon) }
    if (!inSouthKorea(point)) return []
    const [first, ...area] = display_name.split(', ')
    return { ...point, name: name || first, detail: area.slice(0, 3).reverse().join(' ') }
  }))
}

export async function searchPlaces(query: string, signal: AbortSignal): Promise<Place[]> {
  const params = new URLSearchParams({ q: query, limit: '10', bbox: '124.5,33,132,38.7', lang: 'default' })
  const { features } = await getJson<{ features: PhotonFeature[] }>(
    `https://photon.komoot.io/api/?${params}`,
    signal,
  )
  return distinct(features.flatMap(({ geometry, properties: p }) => {
    const [lon, lat] = geometry.coordinates
    const name = p.name ?? [p.street, p.housenumber].filter(Boolean).join(' ')
    if (!name || !inSouthKorea({ lat, lon })) return []
    const area = new Set([p.state, p.city ?? p.county, p.district].filter(Boolean))
    return { name, lat, lon, detail: [...area].join(' ') }
  }))
}
