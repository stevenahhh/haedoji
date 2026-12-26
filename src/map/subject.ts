import type { Map as MapLibre, PaddingOptions } from 'maplibre-gl'
import { app } from '../app.svelte'
import type { Point } from '../core/geo'
import type { Estimate } from '../estimate.svelte'
import { SPOTS, type Place } from '../places'
import { labelRoomAt, MARKER_ROOM, nameRoomAt } from './camera'
import { nameNear, ridgePoint } from './features'

const PLACE_ZOOM = 10
const RIDGE_ZOOM = 14
const LIST_ZOOM = 11

interface Shown {
  current: Estimate | null
  others: Place[]
  isCompare: boolean
  textScale: number
  /** How far the callout reaches above the point. */
  calloutTop: number
  calloutSide: number
}

interface View {
  points: Point[]
  room: PaddingOptions
  maxZoom?: number
  /** The answer needs its place above the point; beside places just found it gives way instead. */
  hasCallout?: boolean
}

/** What the map has to show: the point with its ridge, what was found, the lists, or the country. */
export function viewOf({ current, others, isCompare, textScale, calloutTop, calloutSide }: Shown): View {
  const labelRoom = labelRoomAt(textScale, calloutTop, calloutSide)
  if (current) {
    const { delay, nearby, place } = current
    if (nearby?.done && others.length) {
      return { points: [place, ...others], room: MARKER_ROOM, maxZoom: LIST_ZOOM }
    }
    const ridge = delay === null || delay > 0 ? ridgePoint(current) : null
    return ridge
      ? { points: [place, ridge], room: labelRoom, maxZoom: RIDGE_ZOOM, hasCallout: true }
      : { points: [place], room: labelRoom, maxZoom: PLACE_ZOOM, hasCallout: true }
  }
  const { places } = app.comparison
  if (isCompare && places.length) {
    return { points: places, room: nameRoomAt(textScale), maxZoom: LIST_ZOOM }
  }
  if (app.isFiltered) return { points: app.mapSpots, room: MARKER_ROOM, maxZoom: LIST_ZOOM }
  if (others.length) return { points: others.slice(0, 1), room: MARKER_ROOM, maxZoom: LIST_ZOOM }
  return { points: SPOTS, room: MARKER_ROOM }
}

/** Gives a tapped point the name that the map has nearby. */
export function nameChosen(map: MapLibre) {
  if (!app.current || !app.needsName) return
  const { lat, lon } = app.current.place
  const name = nameNear(map, { lat, lon })
  if (name) app.nameChosen(name)
}
