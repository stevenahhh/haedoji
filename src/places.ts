import type { Point } from './core/geo'
import { distanceBetween, inSouthKorea } from './core/korea'
import spots from './data/spots.json'

export interface Place extends Point {
  name: string
  detail?: string
  /** The position stands for a wider area, so the view from it may differ. */
  approximate?: boolean
}

export interface Spot extends Place {
  region: string
  kind: 'coast' | 'mountain' | 'island' | 'inland'
  /** Only the name points to a sunrise; no source says that people watch it there. */
  nameOnly?: boolean
}

export const KINDS: Record<Spot['kind'], string> = {
  coast: '바닷가',
  mountain: '산',
  island: '섬',
  inland: '내륙',
}

export const SPOTS = (spots as Spot[]).map((spot) => ({
  ...spot,
  detail: [
    spot.region,
    KINDS[spot.kind],
    spot.approximate && '대략적인 위치',
    spot.nameOnly && '해돋이 기록은 확인 못 함',
  ]
    .filter(Boolean)
    .join(' · '),
}))

export const REGIONS = [...new Set(SPOTS.map(({ region }) => region))]

export const samePlace = (a: Point, b: Point) => distanceBetween(a, b) < 50

export function spotsNear(place: Point, within: number, limit: number): Spot[] {
  return SPOTS.map((spot) => ({ spot, distance: distanceBetween(place, spot) }))
    .filter(({ distance }) => distance > 300 && distance < within)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, limit)
    .map(({ spot }) => spot)
}

const fold = (text: string) => text.replace(/\s/g, '').toLowerCase()

export function findSpots(query: string): Spot[] {
  const wanted = fold(query)
  if (!wanted) return []
  return SPOTS.filter(({ name }) => fold(name).includes(wanted)).slice(0, 5)
}

interface PhotonFeature {
  geometry: { coordinates: [number, number] }
  properties: Partial<
    Record<'name' | 'street' | 'housenumber' | 'district' | 'city' | 'county' | 'state', string>
  >
}

export async function searchPlaces(query: string, signal: AbortSignal): Promise<Place[]> {
  const params = new URLSearchParams({ q: query, limit: '10', bbox: '124.5,33,132,38.7' })
  const response = await fetch(`https://photon.komoot.io/api/?${params}`, { signal })
  if (!response.ok) throw new Error(`Photon: HTTP ${response.status}`)
  const { features }: { features: PhotonFeature[] } = await response.json()
  return features.flatMap(({ geometry, properties: p }) => {
    const [lon, lat] = geometry.coordinates
    const name = p.name ?? [p.street, p.housenumber].filter(Boolean).join(' ')
    if (!name || !inSouthKorea({ lat, lon })) return []
    const area = new Set([p.state, p.city ?? p.county, p.district].filter(Boolean))
    return { name, lat, lon, detail: [...area].join(' ') }
  })
}
