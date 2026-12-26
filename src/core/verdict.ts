import type { ModelClouds } from './forecast'
import { koreanMidnight } from './sun'
import type { Horizon } from './terrain'

export type SkyOutlook = 'clear' | 'gaps' | 'cloudy' | 'unknown'
export type RidgeTrust = 'good' | 'rough' | 'check'

/** Tested cloud forecasts end at seven days, so later dates get time and terrain only. */
export const FORECAST_DAYS = 7
const MIN_MODELS = 3

/** Assumed limits on median low cloud in percent. Too few mornings exist to fit them. */
const CLEAR_UP_TO = 30
const GAPS_UP_TO = 65

const median = (values: number[]) => {
  const sorted = values.toSorted((a, b) => a - b)
  const middle = sorted.length >> 1
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}
const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length

const outlook = (lowClouds: number[]): SkyOutlook => {
  if (lowClouds.length < MIN_MODELS) return 'unknown'
  const low = median(lowClouds)
  if (low <= CLEAR_UP_TO) return 'clear'
  return low <= GAPS_UP_TO ? 'gaps' : 'cloudy'
}

/** Whether the Sun can be seen once it is up, from low cloud above the point. */
export const skyOutlook = (models: ModelClouds[]) => outlook(models.map(({ low }) => low))

/** The moment on the sea horizon. No observations have confirmed this estimate. */
export const horizonOutlook = (models: ModelClouds[]) =>
  outlook(models.flatMap(({ horizonLow }) => (horizonLow.length ? mean(horizonLow) : [])))

/** Buildings and trees are not in the terrain data, which matters most for near ridges. */
export function ridgeTrust({ ridge }: Horizon): RidgeTrust {
  if (ridge.height === 0 || ridge.distance >= 5_000) return 'good'
  return ridge.distance >= 1_000 ? 'rough' : 'check'
}

export const hasForecast = (day: string, now: number) =>
  koreanMidnight(day) - now < FORECAST_DAYS * 86_400_000
