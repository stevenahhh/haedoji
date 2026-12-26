import type { Map as MapLibre } from 'maplibre-gl'
import { recallForTab, storeForTab } from '../storage'

export interface KeptView {
  center: [number, number]
  zoom: number
}

interface Stored extends KeptView {
  /** What was shown, because a view belongs to the place or list it was left at. */
  address: string
}

export function storeView(map: MapLibre) {
  const { lng, lat } = map.getCenter()
  const view: Stored = { center: [lng, lat], zoom: map.getZoom(), address: location.hash }
  storeForTab('map', view)
}

export function recallView(): KeptView | null {
  const kept = recallForTab('map') as Stored | null
  const isWhole = Array.isArray(kept?.center) && typeof kept.zoom === 'number'
  return isWhole && kept.address === location.hash ? kept : null
}
