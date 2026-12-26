import type { Map as MapLibre } from 'maplibre-gl'
import { recallForTab, storeForTab } from '../storage'

export interface KeptView {
  center: [number, number]
  zoom: number
}

export function storeView(map: MapLibre) {
  const { lng, lat } = map.getCenter()
  storeForTab('map', { center: [lng, lat], zoom: map.getZoom() })
}

export function recallView(): KeptView | null {
  const kept = recallForTab('map') as KeptView | null
  return Array.isArray(kept?.center) && typeof kept.zoom === 'number' ? kept : null
}
