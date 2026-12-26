import { apparentAngle, destination, type Point } from './geo'
import { altitudeAtHorizon, sunPosition, tableSunrise } from './sun'

export interface ElevationSource {
  /** Ground height in metres, never below 0. Rejects when the data cannot be loaded. */
  elevation(point: Point, detail: 'near' | 'far'): Promise<number>
}

export interface ProfileSample {
  distance: number
  height: number
  angle: number
}

export interface Horizon {
  azimuth: number
  /** The sample that sets the horizon: a ridge, or the sea horizon when its height is 0. */
  ridge: ProfileSample
  /** Something within 500 m may stand higher than the ridge: a slope, a building or trees. */
  nearObstacle: boolean
  profile: ProfileSample[]
}

export interface TerrainSunrise {
  ground: number
  /** Sunrise over a flat horizon at sea level. */
  tableTime: number
  /** First moment the Sun clears the terrain, or null when it stays hidden for three hours. */
  clearTime: number | null
  azimuth: number
  horizon: Horizon
}

const EYE_HEIGHT_M = 1.7
const FIRST_SAMPLE_M = 60
const MAX_DISTANCE_M = 220_000
const NEAR_DISTANCE_M = 15_000
/**
 * The elevation data is a surface model that stands about 14 m too high in dense forest.
 * Close to the viewer that error alone could hide the Sun, so it is taken off there.
 */
const DOUBTFUL_DISTANCE_M = 500
const SURFACE_ERROR_M = 15
/** Hallasan, the highest ground in South Korea, is 1,947 m. */
const HIGHEST_GROUND_M = 1_950
const BATCH = 48
const AZIMUTH_STEP = 0.5
const TIME_STEP_MS = 10_000
const EARLIEST_MS = 15 * 60_000
const LATEST_MS = 3 * 60 * 60_000

const DISTANCES: number[] = []
for (let d = FIRST_SAMPLE_M; d <= MAX_DISTANCE_M; d += Math.max(20, d * 0.006)) DISTANCES.push(d)

export async function horizonAlong(
  dem: ElevationSource,
  from: Point,
  eye: number,
  azimuth: number,
): Promise<Horizon> {
  const profile: ProfileSample[] = []
  let ridge: ProfileSample = { distance: 0, height: 0, angle: -90 }
  let nearest = -90
  for (let start = 0; start < DISTANCES.length; start += BATCH) {
    const batch = DISTANCES.slice(start, start + BATCH)
    if (apparentAngle(HIGHEST_GROUND_M, eye, batch[0]) < ridge.angle) break
    const heights = await Promise.all(
      batch.map((distance) =>
        dem.elevation(
          destination(from, azimuth, distance),
          distance < NEAR_DISTANCE_M ? 'near' : 'far',
        ),
      ),
    )
    heights.forEach((height, i) => {
      const distance = batch[i]
      const sample = { distance, height, angle: apparentAngle(height, eye, distance) }
      profile.push(sample)
      const doubtful = distance < DOUBTFUL_DISTANCE_M
      if (doubtful) nearest = Math.max(nearest, sample.angle)
      const angle = doubtful
        ? apparentAngle(height - SURFACE_ERROR_M, eye, distance)
        : sample.angle
      if (angle > ridge.angle) ridge = { ...sample, angle }
    })
  }
  return { azimuth, ridge, nearObstacle: nearest > ridge.angle, profile }
}

export async function terrainSunrise(
  dem: ElevationSource,
  point: Point,
  day: string,
): Promise<TerrainSunrise> {
  const ground = await dem.elevation(point, 'near')
  const eye = ground + EYE_HEIGHT_M
  const tableTime = tableSunrise(point, day)

  const horizons = new Map<number, Promise<Horizon>>()
  const horizonAt = (azimuth: number) => {
    const key = Math.round(azimuth / AZIMUTH_STEP) * AZIMUTH_STEP
    let horizon = horizons.get(key)
    if (!horizon) horizons.set(key, (horizon = horizonAlong(dem, point, eye, key)))
    return horizon
  }

  for (let t = tableTime - EARLIEST_MS; t <= tableTime + LATEST_MS; t += TIME_STEP_MS) {
    const sun = sunPosition(t, point)
    const horizon = await horizonAt(sun.azimuth)
    if (sun.altitude >= altitudeAtHorizon(horizon.ridge.angle)) {
      return { ground, tableTime, clearTime: t, azimuth: sun.azimuth, horizon }
    }
  }
  const { azimuth } = sunPosition(tableTime, point)
  return { ground, tableTime, clearTime: null, azimuth, horizon: await horizonAt(azimuth) }
}
