import { Marker, type LngLat, type Map as MapLibre } from 'maplibre-gl'

const EDGE_PX = 44
const SPEED_PX = 7

interface Drag {
  element: HTMLElement
  at: { lat: number; lon: number }
  /** Says whether the new point was taken; otherwise the marker goes back. */
  ondrop: (point: LngLat) => boolean
}

/** The chosen point, which can be dragged and moves the map when it is held at the edge. */
export function addMarker(map: MapLibre, { element, at, ondrop }: Drag): () => void {
  const start: [number, number] = [at.lon, at.lat]
  const marker = new Marker({ element, anchor: 'bottom', offset: [0, 22], draggable: true })
    .setLngLat(start)
    .addTo(map)
  let frame = 0

  const push = (at: number, size: number) => {
    if (at < EDGE_PX) return -SPEED_PX
    return at > size - EDGE_PX ? SPEED_PX : 0
  }
  const follow = () => {
    cancelAnimationFrame(frame)
    const held = map.project(marker.getLngLat())
    const { clientWidth, clientHeight } = map.getContainer()
    const by: [number, number] = [push(held.x, clientWidth), push(held.y, clientHeight)]
    if (!by[0] && !by[1]) return
    map.panBy(by, { duration: 0 })
    marker.setLngLat(map.unproject(held))
    frame = requestAnimationFrame(follow)
  }

  marker.on('dragstart', () => element.classList.add('callout--dragged'))
  marker.on('drag', follow)
  marker.on('dragend', () => {
    cancelAnimationFrame(frame)
    element.classList.remove('callout--dragged')
    if (!ondrop(marker.getLngLat())) marker.setLngLat(start)
  })
  return () => {
    cancelAnimationFrame(frame)
    marker.remove()
  }
}
