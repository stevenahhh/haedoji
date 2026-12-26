import { describe, expect, test } from 'vitest'
import { readHour, type ModelClouds } from './forecast'
import { hasForecast, horizonOutlook, ridgeTrust, skyOutlook } from './verdict'

const SEVEN = Date.parse('2027-01-01T07:00:00+09:00')
const hourly = (low: Record<string, number | null>) => ({
  time: [SEVEN / 1000, SEVEN / 1000 + 3600],
  ...Object.fromEntries(
    Object.entries(low).map(([model, cover]) => [`cloud_cover_low_${model}`, [100, cover]]),
  ),
})
const model = (low: number, horizonLow: number[] = []): ModelClouds => ({
  model: 'ecmwf_ifs',
  low,
  mid: null,
  high: null,
  horizonLow,
})

describe('reading the forecast', () => {
  test('takes the hour nearest to the moment the sun appears', () => {
    const [clouds] = readHour([hourly({ ecmwf_ifs: 12 })], SEVEN + 39 * 60_000)
    expect(clouds.low).toBe(12)
  })

  test('drops a model that answers without values', () => {
    const models = readHour([hourly({ ecmwf_ifs: null, gfs_seamless: 5 })], SEVEN + 3_600_000)
    expect(models.map((m) => m.model)).toEqual(['gfs_seamless'])
  })

  test('has nothing to say about an hour outside the answer', () => {
    expect(readHour([hourly({ ecmwf_ifs: 0 })], SEVEN + 5 * 3_600_000)).toEqual([])
  })
})

describe('sky outlook', () => {
  test('one overcast model does not outvote the others', () => {
    expect(skyOutlook([12, 1, 24, 3, 79].map((low) => model(low)))).toBe('clear')
  })

  test.each([
    [[40, 50, 60], 'gaps'],
    [[80, 90, 100], 'cloudy'],
    [[0, 0], 'unknown'],
  ])('low cloud %j reads as %s', (lows, expected) => {
    expect(skyOutlook(lows.map((low) => model(low)))).toBe(expected)
  })

  test('cloud far out at sea changes the horizon and not the sky', () => {
    const models = [1, 2, 3].map(() => model(0, [60, 80, 100]))
    expect(skyOutlook(models)).toBe('clear')
    expect(horizonOutlook(models)).toBe('cloudy')
  })
})

test.each([
  [9_000, 0, 'good'],
  [20_000, 440, 'good'],
  [2_500, 47, 'rough'],
  [700, 630, 'check'],
])('a horizon %i m away at %i m height is trusted as %s', (distance, height, expected) => {
  const ridge = { distance, height, angle: 1 }
  expect(ridgeTrust({ azimuth: 118, ridge, profile: [ridge] })).toBe(expected)
})

test('the forecast covers seven days', () => {
  const now = Date.parse('2026-12-26T22:00:00+09:00')
  expect(hasForecast('2027-01-01', now)).toBe(true)
  expect(hasForecast('2027-01-03', now)).toBe(false)
})
