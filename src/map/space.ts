import type { Map as MapLibre } from 'maplibre-gl'
import { setData } from './features'
import { groupSize, NAMES_FROM_ZOOM, showSpots } from './spotLayers'

const COVERS = '[data-cover], .maplibregl-ctrl-attrib, .center-mark'
/** How far a name reaches under the edge of the panel at most. */
const PANEL_PX = 140
const STEP_PX = 20
const EDGE_PX = 2
/** From the ridge to the end of the two lines under it. */
const RIDGE_LABEL_PX = 42
/** What a marker must not lie under or on. */
const LINE_LAYERS = ['mark-names', 'path-ridge-name', 'path-light-name', 'path-blocked-name', 'path-light', 'path-blocked']

interface Disc {
  x: number
  y: number
  r: number
}

/** Sizes of the chosen point and of the ridge. */
const PATH_PX: Record<string, number> = { here: 12, ridge: 6 }

/**
 * Keeps the map readable around what stands on it. Names avoid the controls above the map and
 * the edge of the window; groups and spots give way to marks, to their names, to the path of the
 * light and to the chosen point, while their small dots stay.
 */
export class ClearSpace {
  readonly #map: MapLibre
  readonly #scale: () => number
  #covers = ''
  #marked: string[] = []

  /** Slow tiles delay the idle event, so the map is also cleared as soon as it knows the points. */
  constructor(map: MapLibre, scale: () => number) {
    this.#map = map
    this.#scale = scale
    const refresh = () => this.update(this.#marked)
    map.on('moveend', refresh)
    map.on('idle', refresh)
    map.on('sourcedata', ({ sourceId, isSourceLoaded }) => {
      if (isSourceLoaded && ['marks', 'path'].includes(sourceId)) refresh()
    })
  }

  /** A new style has lost its data. */
  reset() {
    this.#covers = ''
  }

  update(marked: string[]) {
    this.#marked = marked
    if (!this.#map.getLayer('spots')) return
    this.#avoidControls()
    this.#makeWay(marked)
    this.#hideCutLabel()
    this.#foldCallout()
    this.#clearCredits()
  }

  #avoidControls() {
    const boxes = [...document.querySelectorAll<HTMLElement>(COVERS)]
      .filter((element) => !element.closest('[inert]'))
      .map((element) => element.getBoundingClientRect())
    const points = [...boxes, ...panelEdge(), ...windowEdge()]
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
      ...this.#pointsOf('marks').map((point) => ({ ...point, r: markSize(point.properties) * this.#scale() })),
      ...this.#pointsOf('path').map((point) => ({ ...point, r: (PATH_PX[point.properties.part] ?? 0) * this.#scale() })),
      ...centerMark(),
    ].filter(({ r }) => r > 0)
    this.#hideCoveredCenter()
    const callout = document.querySelector('.bubble')?.getBoundingClientRect()
    const isCovered = (x: number, y: number, r: number) =>
      callout !== undefined &&
      x + r > callout.left && x - r < callout.right && y + r > callout.top && y - r < callout.bottom
    const single = this.#map.getZoom() < NAMES_FROM_ZOOM ? 8 : 13
    const inTheWay = this.#pointsOf('spots').filter(({ x, y, properties }) => {
      const r = (properties.point_count ? groupSize(properties.point_count) : single) * this.#scale()
      const isUnder = discs.some((disc) => Math.hypot(disc.x - x, disc.y - y) < r + disc.r + 2 * EDGE_PX)
      return isUnder || isCovered(x, y, r) || this.#isOnLine(x, y, r)
    })
    showSpots(this.#map, {
      groups: inTheWay.flatMap(({ properties }) => properties.cluster_id ?? []),
      spots: inTheWay.flatMap(({ properties }) => properties.index ?? []),
      marked,
    })
  }

  /** On a short phone with large text the sheet would cut the ridge label, which it says in words anyway. */
  #hideCutLabel() {
    const ridge = this.#pointsOf('path').find(({ properties }) => properties.part === 'ridge')
    const sheet = document.querySelector('.panel:not([hidden])')?.getBoundingClientRect()
    if (!ridge || !sheet) return
    const isCut = sheet.width >= innerWidth && ridge.y + RIDGE_LABEL_PX * this.#scale() > sheet.top
    const opacity = isCut ? 0 : 1
    if (this.#map.getPaintProperty('path-ridge-name', 'text-opacity') === opacity) return
    this.#map.setPaintProperty('path-ridge-name', 'text-opacity', opacity)
  }

  /** On the smallest phones with large text the answer needs the corner; a smaller sheet shows the credits again. */
  #clearCredits() {
    const credits = document.querySelector('.maplibregl-ctrl-attrib.maplibregl-compact')
    const bubble = document.querySelector('.bubble')
    if (!credits) return
    const a = credits.getBoundingClientRect()
    const b = bubble?.getBoundingClientRect()
    const isUnder = b !== undefined && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
    credits.classList.toggle('credits--under', isUnder && !bubble!.classList.contains('bubble--folded'))
  }

  /** Places that were just found matter more here than the answer, which the panel repeats at its top. */
  #foldCallout() {
    const bubble = document.querySelector('.bubble')
    if (!bubble) return
    const { left, right, top, bottom } = bubble.getBoundingClientRect()
    const isInTheWay = this.#pointsOf('marks').some(({ x, y, properties }) => {
      const r = markSize(properties) * this.#scale()
      const isFound = properties.type === 'found' || properties.found > 0
      return isFound && x > left - r && x < right + r && y > top - r && y < bottom + r
    })
    bubble.classList.toggle('bubble--folded', isInTheWay)
  }

  /** Under a mark or the callout the cross would only cross out what stands there. */
  #hideCoveredCenter() {
    const [center] = centerMark()
    if (!center) return
    const isOnMark = this.#pointsOf('marks').some(
      ({ x, y, properties }) =>
        Math.hypot(center.x - x, center.y - y) < markSize(properties) * this.#scale() + center.r,
    )
    const callout = document.querySelector('.bubble')?.getBoundingClientRect()
    const isOnCallout =
      callout !== undefined &&
      Math.abs(center.x - (callout.left + callout.right) / 2) < callout.width / 2 + center.r &&
      Math.abs(center.y - (callout.top + callout.bottom) / 2) < callout.height / 2 + center.r
    document.querySelector('.center-mark')?.classList.toggle('center-mark--covered', isOnMark || isOnCallout)
  }

  #isOnLine(x: number, y: number, r: number): boolean {
    const box: [[number, number], [number, number]] = [
      [x - r, y - r],
      [x + r, y + r],
    ]
    return this.#map.queryRenderedFeatures(box, { layers: LINE_LAYERS }).length > 0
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

/** Just outside of the window, so that no name begins or ends there. */
const windowEdge = (): Box[] => [
  { left: -STEP_PX - EDGE_PX, top: 0, width: STEP_PX, height: innerHeight },
  { left: innerWidth + EDGE_PX, top: 0, width: STEP_PX, height: innerHeight },
  { left: 0, top: -STEP_PX - EDGE_PX, width: innerWidth, height: STEP_PX },
]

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
