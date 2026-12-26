import type { Map as MapLibre } from 'maplibre-gl'
import { subjectOf } from '../address'
import { recallForTab, storeForTab } from '../storage'

export interface KeptView {
  center: [number, number]
  zoom: number
}

interface Stored extends KeptView {
  /** What was shown, because a view belongs to the place or comparison it was left at. */
  subject: string
}

/** The lists of spots and of saved places share one view of the map. */
const subject = () => subjectOf(location.hash).replace(/^tab=saved$/, '')

export function storeView(map: MapLibre) {
  const { lng, lat } = map.getCenter()
  const view: Stored = { center: [lng, lat], zoom: map.getZoom(), subject: subject() }
  storeForTab('map', view)
}

/** A view that nobody chose is worked out anew, for whatever size the panel then has. */
export const forgetView = () => storeForTab('map', null)

export function recallView(): KeptView | null {
  const kept = recallForTab('map') as Stored | null
  const isWhole = Array.isArray(kept?.center) && typeof kept.zoom === 'number'
  return isWhole && kept.subject === subject() ? kept : null
}
