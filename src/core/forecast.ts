import { destination, type Point } from './geo'

/** Weather centres that each get one vote, so no second ECMWF model belongs here. */
export const MODELS = {
  ecmwf_ifs: '유럽 ECMWF',
  gfs_global: '미국 GFS',
  icon_global: '독일 ICON',
  jma_msm: '일본 JMA',
  ukmo_global_deterministic_10km: '영국 UKMO',
} as const

export type ModelId = keyof typeof MODELS

export interface ModelClouds {
  model: ModelId
  /** Cloud cover above the point in percent, low cloud reaching up to 3 km. */
  low: number
  mid: number
  high: number | null
  /** Low cloud under the sightline to a Sun on the sea horizon, 75 to 125 km away. */
  horizonLow: number[]
}

export interface CloudForecast {
  models: ModelClouds[]
  readAt: number
}

export class ForecastError extends Error {
  readonly status: number

  constructor(status: number) {
    super(`Open-Meteo: HTTP ${status}`)
    this.status = status
  }
}

type Hourly = Record<string, (number | null)[]>
const LAYERS = ['cloud_cover_low', 'cloud_cover_mid', 'cloud_cover_high']
const HORIZON_DISTANCES_M = [75_000, 100_000, 125_000]
const HOUR_MS = 3_600_000
const TIMEOUT_MS = 15_000

export async function fetchClouds(
  point: Point,
  azimuth: number,
  day: string,
  time: number,
): Promise<CloudForecast> {
  const places = [point, ...HORIZON_DISTANCES_M.map((d) => destination(point, azimuth, d))]
  const query = new URLSearchParams({
    latitude: places.map(({ lat }) => lat.toFixed(4)).join(),
    longitude: places.map(({ lon }) => lon.toFixed(4)).join(),
    hourly: LAYERS.join(),
    models: Object.keys(MODELS).join(),
    timezone: 'Asia/Seoul',
    timeformat: 'unixtime',
    start_date: day,
    end_date: day,
    cell_selection: 'nearest',
  })
  const response = await fetch(`https://api.open-meteo.com/v1/forecast?${query}`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!response.ok) throw new ForecastError(response.status)
  const body: { hourly: Hourly }[] = await response.json()
  return { models: readHour(body.map(({ hourly }) => hourly), time), readAt: Date.now() }
}

/**
 * Clouds above the point come from the last full hour before the Sun appears and those at
 * sea from the next one, the hours the outlook was tested with. Models without values are
 * left out: a missing value is never a clear sky.
 */
export function readHour([here, ...horizon]: Hourly[], time: number): ModelClouds[] {
  const hour = Math.floor(time / HOUR_MS) * HOUR_MS
  const value = (hourly: Hourly, layer: string, model: string, at = hour) =>
    hourly[`${layer}_${model}`]?.[hourly.time.indexOf(at / 1000)] ?? null

  return (Object.keys(MODELS) as ModelId[]).flatMap((model) => {
    const low = value(here, 'cloud_cover_low', model)
    const mid = value(here, 'cloud_cover_mid', model)
    if (low === null || mid === null) return []
    return {
      model,
      low,
      mid,
      high: value(here, 'cloud_cover_high', model),
      horizonLow: horizon
        .map((hourly) => value(hourly, 'cloud_cover_low', model, hour + HOUR_MS))
        .filter((cover) => cover !== null),
    }
  })
}
