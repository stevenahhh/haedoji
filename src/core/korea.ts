import type { Point } from './geo'

/** Rough outline of South Korea and its waters as [lon, lat], without the North and Tsushima. */
const OUTLINE = [
  [124.0, 38.05],
  [124.9, 38.02],
  [125.3, 37.72],
  [125.75, 37.7],
  [126.2, 37.83],
  [126.65, 37.79],
  [126.67, 37.96],
  [126.95, 38.15],
  [127.1, 38.29],
  [127.8, 38.33],
  [128.1, 38.33],
  [128.3, 38.47],
  [128.36, 38.62],
  [132.3, 38.62],
  [132.3, 37.0],
  [129.8, 35.2],
  [129.2, 34.85],
  [128.8, 34.45],
  [127.8, 33.0],
  [124.0, 32.8],
]

export function inSouthKorea({ lat, lon }: Point): boolean {
  let inside = false
  OUTLINE.forEach(([x1, y1], i) => {
    const [x2, y2] = OUTLINE[(i + 1) % OUTLINE.length]
    if (y1 > lat !== y2 > lat && lon < ((x2 - x1) * (lat - y1)) / (y2 - y1) + x1) inside = !inside
  })
  return inside
}

/** Great-circle distance in metres. */
export function distanceBetween(a: Point, b: Point): number {
  const rad = Math.PI / 180
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h))
}
