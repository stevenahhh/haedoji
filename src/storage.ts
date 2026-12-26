import type { Point } from './core/geo'
import { inSouthKorea } from './core/korea'
import { coordinates } from './format'
import { knownSpot, type Place } from './places'

const PREFIX = 'haedoji.'

/** False when the browser refuses to store, so the caller can take the change back. */
export function store(key: 'saved' | 'compared' | 'recent' | 'begun' | 'bestFirst' | 'visit', value: unknown): boolean {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

/** Runs when another tab has changed what is stored. */
export function onStored(key: string, changed: () => void) {
  addEventListener('storage', (event) => {
    if (event.key === PREFIX + key || event.key === null) changed()
  })
}

function recall(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + key) ?? 'null')
  } catch {
    return null
  }
}

/** Only for this tab: it survives a reload and ends with the visit. */
export function storeForTab(key: 'map' | 'left' | 'panel' | 'before', value: unknown) {
  try {
    sessionStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    return
  }
}

export function recallForTab(key: 'map' | 'left' | 'panel' | 'before'): unknown {
  try {
    return JSON.parse(sessionStorage.getItem(PREFIX + key) ?? 'null')
  } catch {
    return null
  }
}

export function recallPlaces(key: 'saved' | 'compared' | 'recent'): Place[] {
  const places = recall(key)
  if (!Array.isArray(places)) return []
  const valid: Place[] = places.filter((place) => place?.name && inSouthKorea(place))
  return valid
    .filter((place, i) => valid.findIndex((other) => pointKey(other) === pointKey(place)) === i)
    .map((place) => ({ ...place, detail: knownSpot(place)?.detail ?? place.detail ?? coordinates(place) }))
}

export const wantsBestFirst = () => recall('bestFirst') === true

/** What was open when the last visit ended, to offer it to the next one. */
export function recallVisit(): { day: string; place: Place | null } | null {
  const last = recall('visit') as { day?: unknown; place?: Place | null } | null
  if (typeof last?.day !== 'string') return null
  const isPlace = Boolean(last.place?.name) && inSouthKorea(last.place!)
  return { day: last.day, place: isPlace ? last.place! : null }
}

export const hasBegun = () => recall('begun') === true || recallPlaces('saved').length > 0

const round = (value: number, digits: number) => Number(value.toFixed(digits))

/** What leaves the memory of the page. A located point keeps only about 100 metres. */
export function keepable({ name, detail, approximate, located, lat, lon }: Place): Place {
  const digits = located ? 3 : 5
  return { name, detail, approximate, located, lat: round(lat, digits), lon: round(lon, digits) }
}

export const pointKey = ({ lat, lon }: Point) => `${lat.toFixed(5)},${lon.toFixed(5)}`
