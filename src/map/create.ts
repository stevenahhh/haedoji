import { Map as MapLibre } from 'maplibre-gl'
import { BOUNDS, MAX_ZOOM, MIN_ZOOM } from './camera'
import type { KeptView } from './view'

const COUNTRY = { center: [127.9, 36.2] as [number, number], zoom: 6 }

interface Keys {
  /** Whether the map shows that it has the keyboard focus. */
  onfocus: (isVisible: boolean) => void
  onenter: (map: MapLibre) => void
}

/** Null where the browser cannot draw it, such as an iPhone in lockdown mode. */
export function createMap(container: HTMLElement, kept: KeptView | null, keys: Keys): MapLibre | null {
  try {
    const map = new MapLibre({
      container,
      ...(kept ?? COUNTRY),
      minZoom: MIN_ZOOM,
      maxZoom: MAX_ZOOM,
      maxBounds: BOUNDS,
      dragRotate: false,
      boxZoom: false,
      attributionControl: false,
      locale: {
        'Map.Title': '해돋이 지점을 고르는 지도. 화살표로 옮기고 엔터로 중앙을 고릅니다',
        'AttributionControl.ToggleAttribution': '지도 자료 출처',
      },
    })
    map.touchZoomRotate.disableRotation()
    map.keyboard.disableRotation()
    const canvas = map.getCanvas()
    canvas.addEventListener('focus', () => keys.onfocus(canvas.matches(':focus-visible')))
    canvas.addEventListener('blur', () => keys.onfocus(false))
    canvas.addEventListener('keydown', ({ key }) => {
      if (key === 'Enter') keys.onenter(map)
    })
    return map
  } catch {
    return null
  }
}
