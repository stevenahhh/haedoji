import type { Point } from './core/geo'
import { inSouthKorea } from './core/korea'
import { koreanMidnight } from './core/sun'
import { coordinates } from './format'
import { SPOTS, UNNAMED, type Place } from './places'
import { keepable, pointKey } from './storage'

interface Shown {
  day: string
  place: Place | null
}

/** The part of the address that brings back the same view on another device. */
export function hashFor({ day, place }: Shown): string {
  const params = new URLSearchParams({ day })
  if (place) {
    const { name, lat, lon } = keepable(place)
    params.set('at', `${lat},${lon}`)
    params.set('name', name)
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
  const [lat, lon] = (params.get('at') ?? '').split(',').map(Number)
  const isPlace = Boolean(lat && lon)
  const isHere = isPlace && inSouthKorea({ lat, lon })
  return {
    day: day && !Number.isNaN(koreanMidnight(day)) ? day : null,
    place: isHere ? placeAt({ lat, lon }, params.get('name')) : null,
    isAbroad: isPlace && !isHere,
  }
}
