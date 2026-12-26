export interface Point {
  lat: number
  lon: number
}

export const RAD = Math.PI / 180
export const EARTH_RADIUS_M = 6_371_000

/** Terrestrial refraction coefficient, shared by ridge angles, sea dip and sunrise time. */
export const REFRACTION_K = 0.14

/** Point reached from `from` after `distance` metres along `azimuth` degrees clockwise from north. */
export function destination(from: Point, azimuth: number, distance: number): Point {
  const arc = distance / EARTH_RADIUS_M
  const lat = from.lat * RAD
  const bearing = azimuth * RAD
  const sinLat =
    Math.sin(lat) * Math.cos(arc) + Math.cos(lat) * Math.sin(arc) * Math.cos(bearing)
  const lon = Math.atan2(
    Math.sin(bearing) * Math.sin(arc) * Math.cos(lat),
    Math.cos(arc) - Math.sin(lat) * sinLat,
  )
  return { lat: Math.asin(sinLat) / RAD, lon: from.lon + lon / RAD }
}

/** Apparent angle in degrees of a height seen from eye level, after earth curvature and refraction. */
export function apparentAngle(height: number, eye: number, distance: number): number {
  const drop = ((1 - REFRACTION_K) * distance) / (2 * EARTH_RADIUS_M)
  return Math.atan((height - eye) / distance - drop) / RAD
}
