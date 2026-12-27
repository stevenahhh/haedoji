import type { Point } from './geo'
import { getJson } from './request'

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
}

export interface CloudForecast {
  models: ModelClouds[]
  readAt: number
}

type Hourly = Record<string, (number | null)[]>
const LAYERS = ['cloud_cover_low', 'cloud_cover_mid']
const HOUR_MS = 3_600_000
const TIMEOUT_MS = 15_000

const round = (degrees: number) => Number(degrees.toFixed(2))

/** About a kilometre around the point: finer than any model and too coarse for an address. */
async function request({ lat, lon }: Point, day: string): Promise<Hourly> {
  const query = new URLSearchParams({
    latitude: String(round(lat)),
    longitude: String(round(lon)),
    hourly: LAYERS.join(),
    models: Object.keys(MODELS).join(),
    timezone: 'Asia/Seoul',
    timeformat: 'unixtime',
    start_date: day,
    end_date: day,
    cell_selection: 'nearest',
  })
  const { hourly } = await getJson<{ hourly: Hourly }>(
    `https://api.open-meteo.com/v1/forecast?${query}`,
    AbortSignal.timeout(TIMEOUT_MS),
  )
  return hourly
}

export const fetchClouds = async (point: Point, day: string, time: number): Promise<CloudForecast> => ({
  models: readHour(await request(point, day), time),
  readAt: Date.now(),
})

/**
 * The last full hour before the Sun appears, which the outlook was tested with. Models without
 * values are left out: a missing value is never a clear sky.
 */
export function readHour(hourly: Hourly, time: number): ModelClouds[] {
  const at = hourly.time.indexOf((Math.floor(time / HOUR_MS) * HOUR_MS) / 1000)
  const value = (layer: string, model: string) => hourly[`${layer}_${model}`]?.[at] ?? null

  return (Object.keys(MODELS) as ModelId[]).flatMap((model) => {
    const low = value('cloud_cover_low', model)
    const mid = value('cloud_cover_mid', model)
    return low === null || mid === null ? [] : { model, low, mid }
  })
}
