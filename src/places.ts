import type { Point } from './core/geo'
import { distanceBetween } from './core/korea'
import spots from './data/spots.json'

export interface Place extends Point {
  name: string
  detail?: string
  /** The position stands for a wider area, so the view from it may differ. */
  approximate?: boolean
  /** Comes from the location of the device, so it is only kept and shared coarsely. */
  located?: boolean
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
    spot.nameOnly && '이름으로 짐작',
  ]
    .filter(Boolean)
    .join(' · '),
}))

export const REGIONS = [...new Set(SPOTS.map(({ region }) => region))]

/** Stands for a tapped point until the map knows a name nearby. */
export const UNNAMED = '선택한 지점'

/** The spot at a kept point, which holds only what a person may have changed. */
export const knownSpot = (place: Point): Spot | undefined => SPOTS.find((spot) => samePlace(spot, place))

/** Tells points apart that were tapped near the same town; a known spot needs nothing. */
export const ownDetail = (place: Place) => (knownSpot(place) ? undefined : place.detail)

export const fullName = (place: Place) => [place.name, ownDetail(place)].filter(Boolean).join(' ')

export const spotKey = ({ name, lat, lon }: Place) => `${name} ${lat},${lon}`

export const samePlace = (a: Point, b: Point) => distanceBetween(a, b) < 50

export function spotsNear(place: Point, within: number, limit: number): Spot[] {
  return SPOTS.map((spot) => ({ spot, distance: distanceBetween(place, spot) }))
    .filter(({ distance }) => distance > 300 && distance < within)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, limit)
    .map(({ spot }) => spot)
}

/** Letters instead of syllables, so 간저 already finds 간절곶 while it is being typed. */
const letters = (text: string) => text.replace(/\s/g, '').toLowerCase().normalize('NFD')
const UNFINISHED = /[ㄱ-ㅎㅏ-ㅣ]+$/

/** The query without the letters that a Korean keyboard has not joined to a syllable yet. */
export const settled = (query: string) => query.trim().replace(UNFINISHED, '')

/** Other names of the regions, as people write them. */
const FULL_REGIONS: Record<string, string[]> = {
  강원: ['강원특별자치도'],
  경남: ['경상남도'],
  경북: ['경상북도'],
  전남광주: ['전라남도', '전남', '광주'],
  전북: ['전라북도', '전북특별자치도'],
  제주: ['제주특별자치도'],
  충남: ['충청남도'],
  충북: ['충청북도'],
}
const CITY_OR_PROVINCE = /(특별자치시|특별시|광역시|시|도)$/

function isRegion(region: string, query: string): boolean {
  const short = query.replace(CITY_OR_PROVINCE, '')
  const names = [region, ...(FULL_REGIONS[region] ?? [])]
  return names.includes(query) || names.includes(short)
}

function rank(place: Place & Partial<Spot>, wanted: string, query: string): number {
  const name = letters(place.name)
  if (name === wanted) return 0
  if (name.startsWith(wanted)) return 1
  if (name.includes(wanted)) return 2
  const isArea = isRegion(place.region ?? '', query) || (place.kind && KINDS[place.kind] === query)
  return isArea ? 3 : Infinity
}

/** Every place that fits, best match first. */
export function matching<T extends Place>(places: T[], query: string): T[] {
  const wanted = letters(settled(query))
  if (!wanted) return places
  return places
    .map((place) => ({ place, rank: rank(place, wanted, settled(query)) }))
    .filter(({ rank }) => rank < Infinity)
    .sort((a, b) => a.rank - b.rank)
    .map(({ place }) => place)
}

function distanceOfWords(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    row = next
  }
  return row[b.length]
}

/** Spots whose name begins almost like the query, for a slip of the finger. */
export function similarSpots(query: string, limit = 3): Spot[] {
  const wanted = letters(settled(query))
  if (wanted.length < 4) return []
  return SPOTS.map((spot) => ({
    spot,
    slips: distanceOfWords(wanted, letters(spot.name).slice(0, wanted.length)),
  }))
    .filter(({ slips }) => slips <= Math.ceil(wanted.length / 5))
    .sort((a, b) => a.slips - b.slips)
    .slice(0, limit)
    .map(({ spot }) => spot)
}
