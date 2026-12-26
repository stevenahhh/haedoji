import { Point as Point2D, type GeoJSONSource, type Map as MapLibre, type MapGeoJSONFeature } from 'maplibre-gl'
import { app } from '../app.svelte'
import type { Point } from '../core/geo'
import { SPOTS } from '../places'
import { NAMES_FROM_ZOOM } from './spotLayers'

interface Pixel {
  x: number
  y: number
}

const SPOT_LAYERS = ['spot-groups', 'spots', 'spot-kinds', 'spot-names']
const TWO_PRESSES_MS = 400
const HIT_PX = 14
/** Close to its size, because between the dots a press chooses any other point. */
const DOT_HIT_PX = 5

const centerOfPoint = (geometry: GeoJSON.Geometry) =>
  (geometry as GeoJSON.Point).coordinates as [number, number]

/** What a pointer does on the map: names under it, pressed looks and the choice of a point. */
export class MapPointer {
  /** Where a point was just pressed, shown before the choice is made. */
  pressed = $state.raw<Pixel | null>(null)
  hovered = $state.raw<(Pixel & { name: string }) | null>(null)
  #marked: { id: string | number; state: 'hover' | 'pressed' }[] = []
  #choice: ReturnType<typeof setTimeout> | undefined
  readonly #map: MapLibre
  readonly #openGroup: (center: [number, number], zoom: number) => void

  constructor(map: MapLibre, openGroup: (center: [number, number], zoom: number) => void) {
    this.#map = map
    this.#openGroup = openGroup
    map.on('move', () => (this.hovered = null))
    /** A double tap reaches the map as a zoom and not as a second click. */
    map.on('zoomstart', () => this.#forget())
    map.on('mousemove', ({ point }) => this.#hover(this.#spotAt(point), point))
    map.on('mouseout', () => this.#hover(undefined))
    map.on('mousedown', ({ point }) => this.#mark('pressed', this.#spotAt(point)))
    map.on('mouseup', () => this.#mark('pressed'))
    map.on('click', ({ point, lngLat }) => this.#select(point, { lat: lngLat.lat, lon: lngLat.lng }))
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
      this.#map.removeFeatureState({ source: 'spots', id: old.id }, state)
    }
    this.#marked = this.#marked.filter((entry) => entry.state !== state)
    if (feature?.id === undefined || feature.source !== 'spots') return
    this.#map.setFeatureState({ source: 'spots', id: feature.id }, { [state]: true })
    this.#marked.push({ id: feature.id, state })
  }

  #hover(feature?: MapGeoJSONFeature, at?: Pixel) {
    this.#map.getCanvas().style.cursor = feature ? 'pointer' : 'crosshair'
    this.#mark('hover', feature)
    const name = feature?.properties.name
    const isUnnamed = this.#map.getZoom() < NAMES_FROM_ZOOM
    this.hovered = name && at && isUnnamed ? { x: at.x, y: at.y, name } : null
  }

  /** A second press within the pause is a zoom, so the choice waits while its mark already shows. */
  #select(at: Pixel, chosen: Point) {
    if (this.#choice) return this.#forget()
    const hit = this.#spotAt(at)
    this.pressed = hit ? null : at
    this.#choice = setTimeout(() => {
      this.#choice = undefined
      this.pressed = null
      if (hit) void this.#open(hit)
      else app.chooseOnMap(chosen)
    }, TWO_PRESSES_MS)
  }

  #forget() {
    clearTimeout(this.#choice)
    this.#choice = undefined
    this.pressed = null
  }

  async #open({ properties, geometry }: MapGeoJSONFeature) {
    const { index, cluster_id: group } = properties
    if (group === undefined) return app.choose(SPOTS[index])
    const zoom = await this.#map.getSource<GeoJSONSource>('spots')!.getClusterExpansionZoom(group)
    this.#openGroup(centerOfPoint(geometry), zoom)
  }
}
