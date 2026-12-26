import { Point as Point2D, type GeoJSONSource, type Map as MapLibre, type MapGeoJSONFeature } from 'maplibre-gl'
import { app } from '../app.svelte'
import type { Point } from '../core/geo'
import { SPOTS } from '../places'
import { NAMES_FROM_ZOOM } from './spotLayers'

interface Pixel {
  x: number
  y: number
}

const SPOT_LAYERS = ['marks', 'spot-groups', 'spots', 'spot-kinds', 'spot-names']
/** As long as the systems wait for the second press of a double click or a double tap. */
const TWO_PRESSES_MS = { mouse: 500, touch: 400 }
const SAME_PLACE_PX = { mouse: 8, touch: 30 }
const HIT_PX = 14
/** Close to its size, because between the dots a press chooses any other point. */
const DOT_HIT_PX = 5

const centerOfPoint = (geometry: GeoJSON.Geometry) =>
  (geometry as GeoJSON.Point).coordinates as [number, number]

/** Dots are too small to show that they were pressed, so a sign beside them does it. */
const isMarker = ({ source }: MapGeoJSONFeature) => source === 'spots' || source === 'marks'

/** What a pointer does on the map: names under it, pressed looks and the choice of a point. */
export class MapPointer {
  /** Where a point was just pressed, shown before the choice is made. */
  pressed = $state.raw<Pixel | null>(null)
  hovered = $state.raw<(Pixel & { name: string }) | null>(null)
  #marked: { source: string; id: string | number; state: 'hover' | 'pressed' }[] = []
  #choice: ReturnType<typeof setTimeout> | undefined
  #last: { at: Pixel; time: number } | null = null
  readonly #map: MapLibre
  readonly #openGroup: (center: [number, number], zoom: number) => void

  constructor(map: MapLibre, openGroup: (center: [number, number], zoom: number) => void) {
    this.#map = map
    this.#openGroup = openGroup
    map.on('move', () => (this.hovered = null))
    /** A double tap reaches the map as a zoom and not as a second click. */
    map.on('zoomstart', ({ originalEvent }) => {
      if (!/^(touch|dblclick)/.test(originalEvent?.type ?? '')) return
      this.#forget()
      if (this.#last) this.#last.time = originalEvent!.timeStamp
    })
    map.on('mousemove', ({ point }) => this.#hover(this.#spotAt(point), point))
    map.on('mouseout', () => this.#hover(undefined))
    map.on('mousedown', ({ point }) => this.#mark('pressed', this.#spotAt(point)))
    map.on('mouseup', () => this.#mark('pressed'))
    map.on('click', ({ point, lngLat, originalEvent }) => {
      const by = (originalEvent as PointerEvent).pointerType === 'mouse' ? 'mouse' : 'touch'
      this.#select(point, { lat: lngLat.lat, lon: lngLat.lng }, by, originalEvent.timeStamp)
    })
  }

  #spotAt(at: Pixel): MapGeoJSONFeature | undefined {
    if (!this.#map.getLayer('spots')) return undefined
    const [marker] = this.#within(HIT_PX, at, SPOT_LAYERS)
    if (marker) return marker
    const away = ({ geometry }: MapGeoJSONFeature) =>
      this.#map.project(centerOfPoint(geometry)).dist(new Point2D(at.x, at.y))
    return this.#within(DOT_HIT_PX, at, ['spot-dots']).sort((a, b) => away(a) - away(b))[0]
  }

  #within(reach: number, { x, y }: Pixel, layers: string[]): MapGeoJSONFeature[] {
    const box: [[number, number], [number, number]] = [
      [x - reach, y - reach],
      [x + reach, y + reach],
    ]
    return this.#map.queryRenderedFeatures(box, { layers })
  }

  #mark(state: 'hover' | 'pressed', feature?: MapGeoJSONFeature) {
    if (!this.#map.getSource('spots')) return
    for (const old of this.#marked.filter((entry) => entry.state === state)) {
      this.#map.removeFeatureState({ source: old.source, id: old.id }, state)
    }
    this.#marked = this.#marked.filter((entry) => entry.state !== state)
    if (feature?.id === undefined || !isMarker(feature)) return
    const { source, id } = feature
    this.#map.setFeatureState({ source, id }, { [state]: true })
    this.#marked.push({ source, id, state })
  }

  #hover(feature?: MapGeoJSONFeature, at?: Pixel) {
    this.#map.getCanvas().style.cursor = feature ? 'pointer' : 'crosshair'
    this.#mark('hover', feature)
    const name = feature?.source === 'marks' ? undefined : feature?.properties.name
    const isUnnamed = this.#map.getZoom() < NAMES_FROM_ZOOM
    this.hovered = name && at && isUnnamed ? { x: at.x, y: at.y, name } : null
  }

  /** A further press within the pause is a zoom, so the choice waits while its mark already shows. */
  #select(at: Pixel, chosen: Point, by: 'mouse' | 'touch', time: number) {
    const before = this.#last
    this.#last = { at, time }
    this.#forget()
    const isSamePlace = before && Math.hypot(before.at.x - at.x, before.at.y - at.y) < SAME_PLACE_PX[by]
    if (isSamePlace && time - before.time < TWO_PRESSES_MS[by]) return
    const hit = this.#spotAt(at)
    const view = app.arrival
    if (hit && isMarker(hit)) this.#mark('pressed', hit)
    else this.pressed = at
    this.#choice = setTimeout(() => {
      this.#forget()
      if (app.arrival !== view) return
      if (hit) void this.#open(hit)
      else app.chooseOnMap(chosen)
    }, TWO_PRESSES_MS[by])
  }

  #forget() {
    clearTimeout(this.#choice)
    this.pressed = null
    this.#mark('pressed')
  }

  async #open({ properties, geometry, source }: MapGeoJSONFeature) {
    const { index, cluster_id: group, place } = properties
    if (group === undefined) return app.choose(place ? JSON.parse(place) : SPOTS[index])
    const zoom = await this.#map.getSource<GeoJSONSource>(source)!.getClusterExpansionZoom(group)
    this.#openGroup(centerOfPoint(geometry), zoom)
  }
}
