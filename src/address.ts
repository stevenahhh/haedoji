import type { Point } from './core/geo'
import { inSouthKorea } from './core/korea'
import { koreanMidnight } from './core/sun'
import { coordinates } from './format'
import { SPOTS, UNNAMED, type Place } from './places'
import { keepable, pointKey } from './storage'

export type Tab = 'spots' | 'saved' | 'compare'

interface Shown {
  day: string
  place: Place | null
  tab: Tab
  compared: Place[]
}

/** The part of the address that brings back the same view on another device. */
export function hashFor({ day, place, tab, compared }: Shown): string {
  const params = new URLSearchParams({ day })
  if (place) {
    const { name, lat, lon } = keepable(place)
    params.set('at', `${lat},${lon}`)
    params.set('name', name)
  } else if (tab !== 'spots') {
    params.set('tab', tab)
    if (tab === 'compare') {
      for (const { name, lat, lon } of compared) params.append('with', `${lat},${lon},${name}`)
    }
  }
  return `#${params}`
}

/** What an address shows, whatever the day. A kept view of the map or the panel belongs to it. */
export function subjectOf(hash: string): string {
  const params = new URLSearchParams(hash.slice(1))
  for (const key of ['day', 'name']) params.delete(key)
  return params.toString()
}

function placeAt(point: Point, name: string | null): Place {
  const spot = SPOTS.find((candidate) => pointKey(candidate) === pointKey(point))
  return spot ?? { ...point, name: name || UNNAMED, detail: coordinates(point) }
}

export function readAddress() {
  const params = new URLSearchParams(location.hash.slice(1))
  const day = params.get('day')
  const tab = params.get('tab')
  const [lat, lon] = (params.get('at') ?? '').split(',').map(Number)
  const isPlace = Boolean(lat && lon)
  const isHere = isPlace && inSouthKorea({ lat, lon })
  return {
    day: day && !Number.isNaN(koreanMidnight(day)) ? day : null,
    tab: tab === 'saved' || tab === 'compare' ? tab : null,
    place: isHere ? placeAt({ lat, lon }, params.get('name')) : null,
    isAbroad: isPlace && !isHere,
    compared: params.getAll('with').flatMap((entry) => {
      const [lat, lon, ...name] = entry.split(',')
      const point = { lat: Number(lat), lon: Number(lon) }
      return inSouthKorea(point) ? [keepable(placeAt(point, name.join(',')))] : []
    }),
  }
}
