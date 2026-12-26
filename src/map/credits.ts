import { AttributionControl, type Map as MapLibre } from 'maplibre-gl'

const OPEN = 'maplibregl-compact-show'

export function closeCredits(map: MapLibre) {
  const box = map.getContainer().querySelector('.maplibregl-compact')
  box?.classList.remove(OPEN)
  box?.removeAttribute('open')
}

/** The credits; on a phone they open from a button and close like any other popover. */
export function addCredits(map: MapLibre, compact: boolean): () => void {
  const credits = new AttributionControl({ compact })
  const close = (event: PointerEvent | KeyboardEvent) => {
    const isOutside = !(event.target as Element).closest?.('.maplibregl-ctrl-attrib')
    if (event instanceof KeyboardEvent ? event.key === 'Escape' : isOutside) closeCredits(map)
  }
  map.addControl(credits, compact ? 'bottom-left' : 'bottom-right')
  if (compact) closeCredits(map)
  document.addEventListener('pointerdown', close)
  document.addEventListener('keydown', close)
  return () => {
    map.removeControl(credits)
    document.removeEventListener('pointerdown', close)
    document.removeEventListener('keydown', close)
  }
}
