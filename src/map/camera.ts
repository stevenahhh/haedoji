import { MercatorCoordinate, type Map as MapLibre, type PaddingOptions } from 'maplibre-gl'
import type { Point } from '../core/geo'

export const MIN_ZOOM = 3
export const BOUNDS: [[number, number], [number, number]] = [
  [104, 14],
  [152, 47],
]
export const MAX_ZOOM = 16
/**
 * Half of the callout and of the ridge label, which stand around the points and grow with the text.
 * The right side stays as it is, because a phone with large text needs the width for the callout.
 */
export const labelRoomAt = (scale: number, calloutTop: number) => ({
  top: Math.max(88 * scale, calloutTop),
  right: 132,
  bottom: 46 * scale,
  /** The callout never gets wider than most of a phone. */
  left: Math.min(122 * scale, innerWidth * 0.38),
})
/** Half of a name with its time, which moves to the side of its mark that is free. */
export const nameRoomAt = (scale: number) => ({
  top: 40 * scale,
  right: 70 * scale,
  bottom: 40 * scale,
  left: 70 * scale,
})
/** The answer keeps its label whole; compared places keep their distance to each other first. */
const LABEL_SHARE = 0.92
const NAME_SHARE = 0.6
export const MARKER_ROOM = { top: 24, right: 24, bottom: 24, left: 24 }
const TILE_PX = 512
/** Width of the map controls with their distance to the edge. */
const CONTROLS_PX = 58
const SPOT_PX = 24

export const centerOf = (map: MapLibre): Point => {
  const { lat, lng } = map.getCenter()
  return { lat, lon: lng }
}

/** The map never shows anything beyond its bounds, which in a large window stops it earlier. */
export function smallestZoom(map: MapLibre): number {
  const [from, to] = BOUNDS.map((corner) => MercatorCoordinate.fromLngLat(corner))
  const { clientWidth, clientHeight } = map.getContainer()
  const scale = Math.max(clientWidth / (to.x - from.x), clientHeight / (from.y - to.y)) / TILE_PX
  return Math.max(MIN_ZOOM, Math.log2(scale))
}

interface Fit {
  padding: PaddingOptions
  /** Different ways to leave room for labels and controls; the closest view of them wins. */
  rooms: PaddingOptions[]
  /** The callout above the point stays whole; other labels share what is left. */
  hasCallout: boolean
  maxZoom?: number
  duration: number
}

/** The controls stand in the top right corner, so points may go beside or below them. */
export const clearOf = (controls: number, room: PaddingOptions, padding: PaddingOptions) => [
  { ...room, right: Math.max(room.right ?? 0, CONTROLS_PX + SPOT_PX - (padding.right ?? 0)) },
  { ...room, top: Math.max(room.top ?? 0, controls + SPOT_PX - (padding.top ?? 0)) },
]

/** Labels get their room first, but never more than most of the free length. */
function share(most: number, size: number, start = 0, end = 0, before = 0, after = 0) {
  const free = Math.max(0, size - start - end)
  const part = Math.min(1, (free * most) / Math.max(1, before + after))
  return { free, before: before * part, after: after * part }
}

function shareBelowCallout(size: number, start = 0, end = 0, before = 0, after = 0) {
  const free = Math.max(0, size - start - end)
  const kept = Math.min(before, free * LABEL_SHARE)
  return { free, before: kept, after: Math.min(after, free * LABEL_SHARE - kept) }
}

const length = ({ free, before, after }: { free: number; before: number; after: number }) =>
  Math.max(1, free - before - after)

/** Puts the points into the free area, whatever padding the map still has from the view before. */
export function fit(map: MapLibre, points: Point[], { padding, rooms, hasCallout, maxZoom = MAX_ZOOM, duration }: Fit) {
  const places = points.map(({ lat, lon }) => MercatorCoordinate.fromLngLat([lon, lat]))
  const xs = places.map(({ x }) => x)
  const ys = places.map(({ y }) => y)
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const { clientWidth, clientHeight } = map.getContainer()
  const [best] = rooms
    .map((room) => {
      const across = share(hasCallout ? LABEL_SHARE : NAME_SHARE, clientWidth, padding.left, padding.right, room.left, room.right)
      const down = hasCallout
        ? shareBelowCallout(clientHeight, padding.top, padding.bottom, room.top, room.bottom)
        : share(NAME_SHARE, clientHeight, padding.top, padding.bottom, room.top, room.bottom)
      const scale = Math.min(length(across) / (right - left), length(down) / (bottom - top)) / TILE_PX
      const zoom = Math.min(maxZoom, Math.max(MIN_ZOOM, Math.log2(scale)))
      return { zoom, x: across.before - across.after, y: down.before - down.after }
    })
    .sort((a, b) => b.zoom - a.zoom)
  const world = TILE_PX * 2 ** best.zoom
  const center = new MercatorCoordinate(
    (left + right - best.x / world) / 2,
    (top + bottom - best.y / world) / 2,
  ).toLngLat()
  map.easeTo({ center, zoom: best.zoom, padding, duration })
}
