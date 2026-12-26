import { destination, type Point } from './geo'

/** Weather centres that each get one vote, so no second ECMWF model belongs here. */
export const MODELS = {
  ecmwf_ifs: '유럽 ECMWF',
  gfs_seamless: '미국 GFS',
  icon_seamless: '독일 ICON',
  jma_seamless: '일본 JMA',
  ukmo_seamless: '영국 UKMO',
} as const

export type ModelId = keyof typeof MODELS

export interface ModelClouds {
  model: ModelId
  /** Cloud cover above the point in percent, low cloud reaching up to 3 km. */
  low: number
  mid: number | null
  high: number | null
  /** Low cloud under the sightline to a Sun on the sea horizon, 50 to 150 km away. */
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
const HORIZON_DISTANCES_M = [50_000, 100_000, 150_000]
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

/** Models without low cloud for the hour are left out: a missing value is never a clear sky. */
export function readHour([here, ...horizon]: Hourly[], time: number): ModelClouds[] {
  const index = here.time.indexOf((Math.round(time / HOUR_MS) * HOUR_MS) / 1000)
  if (index < 0) return []
  const value = (hourly: Hourly, layer: string, model: string) =>
    hourly[`${layer}_${model}`]?.[index] ?? null

  return (Object.keys(MODELS) as ModelId[]).flatMap((model) => {
    const low = value(here, 'cloud_cover_low', model)
    if (low === null) return []
    return {
      model,
      low,
      mid: value(here, 'cloud_cover_mid', model),
      high: value(here, 'cloud_cover_high', model),
      horizonLow: horizon
        .map((hourly) => value(hourly, 'cloud_cover_low', model))
        .filter((cover) => cover !== null),
    }
  })
}
