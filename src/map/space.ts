import type { Map as MapLibre } from 'maplibre-gl'
import { setData } from './features'
import { groupSize, NAMES_FROM_ZOOM, showSpots } from './spotLayers'

const COVERS = '[data-cover], .maplibregl-ctrl-attrib, .center-mark'
/** How far a name reaches under the edge of the panel at most. */
const PANEL_PX = 140
const STEP_PX = 20
const EDGE_PX = 2
interface Disc {
  x: number
  y: number
  r: number
}

/** Sizes of the chosen point and of the ridge. */
const PATH_PX: Record<string, number> = { here: 12, ridge: 6 }

/**
 * Keeps the map readable around what stands on it. Names avoid the controls above the map, and
 * groups and spots give way to marks and to the chosen point; their small dots stay.
 */
export class ClearSpace {
  readonly #map: MapLibre
  readonly #scale: () => number
  #covers = ''

  constructor(map: MapLibre, scale: () => number) {
    this.#map = map
    this.#scale = scale
  }

  /** A new style has lost its data. */
  reset() {
    this.#covers = ''
  }

  update(marked: string[]) {
    if (!this.#map.getLayer('spots')) return
    this.#avoidControls()
    this.#makeWay(marked)
  }

  #avoidControls() {
    const boxes = [...document.querySelectorAll<HTMLElement>(COVERS)]
      .filter((element) => !element.closest('[inert]'))
      .map((element) => element.getBoundingClientRect())
    const points = [...boxes, ...panelEdge()]
      .flatMap(pointsIn)
      .map((point) => this.#map.unproject(point).toArray())
    const key = JSON.stringify(points)
    if (key === this.#covers) return
    this.#covers = key
    setData(this.#map, 'covers', {
      type: 'FeatureCollection',
      features: points.map((coordinates) => ({
        type: 'Feature',
        properties: {},
        geometry: { type: 'Point', coordinates },
      })),
    })
  }

  #makeWay(marked: string[]) {
    const discs = [
      ...this.#pointsOf('marks').map((point) => ({ ...point, r: markSize(point.properties) })),
      ...this.#pointsOf('path').flatMap((point) => [
        { ...point, r: PATH_PX[point.properties.part] ?? 0 },
        ...(point.properties.part === 'ridge' && point.properties.name ? this.#underLabel(point) : []),
      ]),
      ...centerMark(),
    ].filter(({ r }) => r > 0)
    this.#hideCoveredCenter()
    const single = this.#map.getZoom() < NAMES_FROM_ZOOM ? 8 : 13
    const inTheWay = this.#pointsOf('spots').filter(({ x, y, properties }) => {
      const r = (properties.point_count ? groupSize(properties.point_count) : single) * this.#scale()
      return discs.some((disc) => Math.hypot(disc.x - x, disc.y - y) < r + disc.r + 2 * EDGE_PX)
    })
    showSpots(this.#map, {
      groups: inTheWay.flatMap(({ properties }) => properties.cluster_id ?? []),
      spots: inTheWay.flatMap(({ properties }) => properties.index ?? []),
      marked,
    })
  }

  /** Under a mark or the callout the cross would only cross out what stands there. */
  #hideCoveredCenter() {
    const [center] = centerMark()
    if (!center) return
    const isOnMark = this.#pointsOf('marks').some(({ x, y }) => Math.hypot(center.x - x, center.y - y) < 22)
    const callout = document.querySelector('.bubble')?.getBoundingClientRect()
    const isOnCallout =
      callout !== undefined &&
      Math.abs(center.x - (callout.left + callout.right) / 2) < callout.width / 2 + center.r &&
      Math.abs(center.y - (callout.top + callout.bottom) / 2) < callout.height / 2 + center.r
    document.querySelector('.center-mark')?.classList.toggle('center-mark--covered', isOnMark || isOnCallout)
  }

  /** Discs along the two lines of the ridge label, which stands on the side the light leaves free. */
  #underLabel({ x, y, properties }: { x: number; y: number; properties: Record<string, any> }): Disc[] {
    const side = properties.slope > 0 ? -1 : 1
    return [20, 46, 72].map((away) => ({
      x: x + side * away * this.#scale(),
      y: y + 24 * this.#scale(),
      r: 18 * this.#scale(),
    }))
  }

  #pointsOf(source: string) {
    return this.#map.querySourceFeatures(source).flatMap(({ geometry, properties }) => {
      if (geometry.type !== 'Point') return []
      const { x, y } = this.#map.project(geometry.coordinates as [number, number])
      return { x, y, properties }
    })
  }
}

const markSize = ({ point_count: count, type }: Record<string, any>) =>
  count || type !== 'saved' ? 11 : 13

function centerMark(): Disc[] {
  const box = document.querySelector('.center-mark')?.getBoundingClientRect()
  return box ? [{ x: box.x + box.width / 2, y: box.y + box.height / 2, r: box.width / 2 }] : []
}

/** Only the strip along the free part of the map, since nothing further in is ever seen. */
function panelEdge(): Box[] {
  const panel = document.querySelector<HTMLElement>('.panel:not([hidden])')
  if (!panel) return []
  const { left, top, width, height } = panel.getBoundingClientRect()
  return width >= innerWidth
    ? [{ left, top, width, height: Math.min(height, PANEL_PX / 2) }]
    : [{ left: left + width - PANEL_PX, top, width: PANEL_PX, height }]
}

type Box = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>

function pointsIn({ left, top, width, height }: Box): [number, number][] {
  if (!width || !height) return []
  const steps = (length: number) => Math.max(1, Math.round(length / STEP_PX))
  const [across, down] = [steps(width), steps(height)]
  return Array.from({ length: across * down }, (_, i) => [
    left + ((i % across) + 0.5) * (width / across),
    top + (Math.floor(i / across) + 0.5) * (height / down),
  ])
}
