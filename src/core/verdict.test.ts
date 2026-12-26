import { describe, expect, test } from 'vitest'
import { readHour, type ModelClouds } from './forecast'
import { RequestError } from './request'
import {
  decidingLayer,
  firstForecastDay,
  hasForecast,
  horizonOutlook,
  isEarlyForecast,
  modelsDisagree,
  ridgeTrust,
  skyOutlook,
} from './verdict'

const SEVEN = Date.parse('2027-01-01T07:00:00+09:00')
const MINUTE = 60_000
const hourly = (low: Record<string, [number | null, number | null]>) => ({
  time: [SEVEN / 1000, SEVEN / 1000 + 3600],
  ...Object.fromEntries(
    Object.entries(low).flatMap(([model, cover]) => [
      [`cloud_cover_low_${model}`, cover],
      [`cloud_cover_mid_${model}`, [0, 0]],
    ]),
  ),
})
const model = (low: number, mid = 0, horizonLow: number[] = []): ModelClouds => ({
  model: 'ecmwf_ifs',
  low,
  mid,
  high: null,
  horizonLow,
})

describe('reading the forecast', () => {
  test('uses the full hour before the sun appears here and the next one at sea', () => {
    const here = hourly({ ecmwf_ifs: [12, 90] })
    const sea = hourly({ ecmwf_ifs: [90, 30] })
    const [clouds] = readHour([here, sea], SEVEN + 39 * MINUTE)
    expect(clouds).toMatchObject({ low: 12, horizonLow: [30] })
  })

  test('drops a model that answers without values', () => {
    const models = readHour([hourly({ ecmwf_ifs: [null, 1], gfs_global: [5, 5] })], SEVEN)
    expect(models.map((m) => m.model)).toEqual(['gfs_global'])
  })

  test('has nothing to say about an hour outside the answer', () => {
    expect(readHour([hourly({ ecmwf_ifs: [0, 0] })], SEVEN + 300 * MINUTE)).toEqual([])
  })
})

test.each([
  [429, 'Minutely API request limit exceeded.', 'minute'],
  [429, 'Hourly API request limit exceeded.', 'hour'],
  [429, 'Daily API request limit exceeded.', 'day'],
  [429, 'Too many requests', 'busy'],
  [500, '', null],
])('HTTP %i %s means the limit %s', (status, reason, expected) => {
  expect(new RequestError(status, reason).limit).toBe(expected)
})

describe('outlook', () => {
  test('one overcast model does not outvote the others', () => {
    const models = [12, 1, 24, 3, 79].map((low) => model(low))
    expect(skyOutlook(models)).toBe('clear')
    expect(modelsDisagree(models)).toBe(true)
  })

  test.each([
    [[40, 50, 60], 'gaps'],
    [[90, 95, 100], 'cloudy'],
    [[0, 0], 'unknown'],
  ])('low cloud %j reads as %s', (lows, expected) => {
    expect(skyOutlook(lows.map((low) => model(low)))).toBe(expected)
  })

  test('mid cloud alone can spoil a sky without low cloud', () => {
    expect(skyOutlook([1, 2, 3].map(() => model(0, 80)))).toBe('gaps')
  })

  test('cloud far out at sea changes the horizon and not the sky', () => {
    const models = [1, 2, 3].map(() => model(0, 0, [60, 80, 100]))
    expect(skyOutlook(models)).toBe('clear')
    expect(horizonOutlook(models)).toBe('cloudy')
  })
})

test.each([
  [60, 60, 'low'],
  [0, 100, 'mid'],
  [90, 10, 'low'],
])('low cloud %i and mid cloud %i: the %s layer decides', (low, mid, expected) => {
  expect(decidingLayer([1, 2, 3].map(() => model(low, mid)))).toBe(expected)
})

test.each([
  [9_000, 0, 'good'],
  [20_000, 440, 'good'],
  [2_500, 47, 'rough'],
  [700, 630, 'check'],
])('a horizon %i m away at %i m height is trusted as %s', (distance, height, expected) => {
  const ridge = { distance, height, angle: 1 }
  expect(ridgeTrust({ azimuth: 118, ridge, nearObstacle: false, profile: [ridge] })).toBe(expected)
})

test('the forecast covers seven days and counts as early from the day after tomorrow', () => {
  const now = Date.parse('2026-12-26T22:00:00+09:00')
  expect(hasForecast('2027-01-01', now)).toBe(true)
  expect(hasForecast('2027-01-03', now)).toBe(false)
  expect(isEarlyForecast('2026-12-27', now)).toBe(false)
  expect(isEarlyForecast('2026-12-28', now)).toBe(true)

  const first = firstForecastDay('2027-01-20')
  expect(first).toBe('2027-01-13')
  expect(hasForecast('2027-01-20', Date.parse(`${first}T00:01:00+09:00`))).toBe(true)
  expect(hasForecast('2027-01-20', Date.parse(`${first}T00:00:00+09:00`) - 1)).toBe(false)
})
