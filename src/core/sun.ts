import { RAD, REFRACTION_K, type Point } from './geo'

const DAY_MS = 86_400_000
const MINUTE_MS = 60_000
const SUN_RADIUS_DEG = 16 / 60
const HORIZON_REFRACTION_DEG = 34 / 60

export interface SunPosition {
  /** Geometric altitude of the Sun's centre in degrees, without refraction. */
  altitude: number
  /** Degrees clockwise from north. */
  azimuth: number
}

/**
 * Solar position after the NOAA solar calculator (Meeus, Astronomical Algorithms).
 * The azimuth uses atan2: the formula printed in NOAA's solareqns.PDF has a sign error.
 */
export function sunPosition(ms: number, { lat, lon }: Point): SunPosition {
  const t = (ms / DAY_MS + 2_440_587.5 - 2_451_545) / 36_525
  const meanLon = 280.46646 + t * (36_000.76983 + t * 0.0003032)
  const anomaly = 357.52911 + t * (35_999.05029 - 0.0001537 * t)
  const eccentricity = 0.016708634 - t * (0.000042037 + 0.0000001267 * t)
  const centre =
    Math.sin(anomaly * RAD) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
    Math.sin(2 * anomaly * RAD) * (0.019993 - 0.000101 * t) +
    Math.sin(3 * anomaly * RAD) * 0.000289
  const node = (125.04 - 1934.136 * t) * RAD
  const apparentLon = (meanLon + centre - 0.00569 - 0.00478 * Math.sin(node)) * RAD
  const obliquity =
    (23 +
      (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60 +
      0.00256 * Math.cos(node)) *
    RAD
  const declination = Math.asin(Math.sin(obliquity) * Math.sin(apparentLon))

  const y = Math.tan(obliquity / 2) ** 2
  const equationOfTime =
    (4 / RAD) *
    (y * Math.sin(2 * meanLon * RAD) -
      2 * eccentricity * Math.sin(anomaly * RAD) +
      4 * eccentricity * y * Math.sin(anomaly * RAD) * Math.cos(2 * meanLon * RAD) -
      0.5 * y * y * Math.sin(4 * meanLon * RAD) -
      1.25 * eccentricity * eccentricity * Math.sin(2 * anomaly * RAD))

  const utcMinutes = (ms % DAY_MS) / MINUTE_MS
  const hourAngle = ((utcMinutes + equationOfTime + 4 * lon) / 4 - 180) * RAD
  const phi = lat * RAD
  const altitude = Math.asin(
    Math.sin(phi) * Math.sin(declination) +
      Math.cos(phi) * Math.cos(declination) * Math.cos(hourAngle),
  )
  const azimuth = Math.atan2(
    Math.sin(hourAngle),
    Math.cos(hourAngle) * Math.sin(phi) - Math.tan(declination) * Math.cos(phi),
  )
  return { altitude: altitude / RAD, azimuth: (azimuth / RAD + 540) % 360 }
}

const bennett = (apparent: number) =>
  1 / Math.tan((apparent + 7.31 / (apparent + 4.4)) * RAD) / 60
const BENNETT_SCALE = HORIZON_REFRACTION_DEG / bennett(0)

/**
 * Geometric altitude of the Sun's centre at which its upper edge appears over a
 * horizon at `horizon` degrees. A flat horizon gives the -0.8333 degrees that KASI,
 * USNO and NOAA use. Below 0 the light is also bent between the sea horizon and the
 * eye, which is why a high viewpoint sees the Sun earlier than the visible dip suggests.
 */
export function altitudeAtHorizon(horizon: number): number {
  const refraction =
    horizon > 0
      ? BENNETT_SCALE * bennett(horizon)
      : HORIZON_REFRACTION_DEG - (horizon * REFRACTION_K) / (1 - REFRACTION_K)
  return horizon - refraction - SUN_RADIUS_DEG
}

/** Midnight in Korea for an ISO date such as 2027-01-01. */
export const koreanMidnight = (day: string) => Date.parse(`${day}T00:00:00+09:00`)

/** Sunrise over a flat horizon at sea level, as published by KASI. */
export function tableSunrise(point: Point, day: string): number {
  const target = altitudeAtHorizon(0)
  let before = koreanMidnight(day) + 4 * 60 * MINUTE_MS
  let after = before + 5 * 60 * MINUTE_MS
  while (after - before > 500) {
    const middle = (before + after) / 2
    if (sunPosition(middle, point).altitude > target) after = middle
    else before = middle
  }
  return after
}
