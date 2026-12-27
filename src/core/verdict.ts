import type { ModelClouds } from './forecast'
import { koreanMidnight } from './sun'

export type SkyOutlook = 'clear' | 'gaps' | 'cloudy' | 'unknown'

const DAY_MS = 86_400_000
/** Tested cloud forecasts end at seven days, so later dates get time and terrain only. */
const FORECAST_DAYS = 7
const EARLY_DAYS = 2
const MIN_MODELS = 3
/** Chosen, not measured: by then the Sun stands more than 3 degrees high and its glow is gone. */
const LATE_MINUTES = 20
const MID_CLOUD_WEIGHT = 0.75
const DISAGREEMENT = 0.5

/**
 * Limits from 306 winter mornings at Jeongdongjin and Seongsan with forecasts a few hours
 * old. The Sun followed on 95 % of mornings from 0.7 up, on 44 % between the limits and on
 * 16 % below 0.1. The lower limit was picked on the same mornings and not confirmed on new
 * ones. Forecasts made days ahead are less reliable than that.
 */
const SKY_LIMITS = { clear: 0.7, gaps: 0.1 }
const median = (values: number[]) => {
  const sorted = values.toSorted((a, b) => a - b)
  const middle = sorted.length >> 1
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

const outlook = (openness: number[], limits: typeof SKY_LIMITS): SkyOutlook => {
  if (openness.length < MIN_MODELS) return 'unknown'
  const value = median(openness)
  if (value >= limits.clear) return 'clear'
  return value >= limits.gaps ? 'gaps' : 'cloudy'
}

const skyOpenness = ({ low, mid }: ModelClouds) =>
  (1 - low / 100) * (1 - (MID_CLOUD_WEIGHT * mid) / 100)

/** Whether the Sun can be seen once it is up. */
export const skyOutlook = (models: ModelClouds[]) => outlook(models.map(skyOpenness), SKY_LIMITS)

export function modelsDisagree(models: ModelClouds[]): boolean {
  const openness = models.map(skyOpenness)
  return Math.max(...openness) - Math.min(...openness) >= DISAGREEMENT
}

export const missesSunrise = (delay: number) => delay >= LATE_MINUTES

export const hasForecast = (day: string, now: number) =>
  koreanMidnight(day) - now < FORECAST_DAYS * DAY_MS

export const firstForecastDay = (day: string) =>
  new Date(koreanMidnight(day) - FORECAST_DAYS * DAY_MS + 9 * 3_600_000).toISOString().slice(0, 10)

export const isEarlyForecast = (day: string, now: number) =>
  koreanMidnight(day) - now >= (EARLY_DAYS - 1) * DAY_MS
