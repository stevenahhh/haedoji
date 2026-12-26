import { expect, test } from 'vitest'
import { bestFirst, isBest } from './compare'
import { skyOutlook } from './core/verdict'
import type { Headline } from './estimate.svelte'
import { keepable } from './storage'

type Ranked = Parameters<typeof bestFirst>[0][number]

const estimate = (headline: Headline, clearTime: number | null, low: number[] = [0, 0, 0]) => ({
  place: { name: '', lat: 0, lon: 0 } as Ranked['place'],
  headline,
  terrain: { clearTime } as Ranked['terrain'],
  clouds: { models: low.map((value) => ({ low: value, mid: 0 })) } as Ranked['clouds'],
  sky: skyOutlook(low.map((value) => ({ low: value, mid: 0 })) as NonNullable<Ranked['clouds']>['models']),
})

test('the outlook comes before the time, and a hidden sun comes last', () => {
  const blocked = estimate('blocked', null)
  const cloudy = estimate('cloudy', 1)
  const late = estimate('late', 50)
  const early = estimate('clear', 10)
  const later = estimate('clear', 20)
  const gaps = estimate('gaps', 5)
  expect(bestFirst([blocked, cloudy, later, late, gaps, early])).toEqual([
    early,
    later,
    late,
    gaps,
    cloudy,
    blocked,
  ])
})

test('a lead within the error of the times names no best place', () => {
  const first = estimate('clear', 0)
  expect(isBest([first, estimate('clear', 60_000)])).toBe(false)
  const second = estimate('clear', 360_000)
  expect(isBest([first, second])).toBe(true)
  expect(isBest([{ ...first, place: { ...first.place, approximate: true } }, second])).toBe(false)
})

test('a late sun is ranked by its own sky', () => {
  const clearLate = estimate('late', 1)
  const gapsLate = estimate('late', 2, [50, 50, 50])
  const noForecast = { ...estimate('late', 3), clouds: null, sky: null }
  const gaps = estimate('gaps', 4, [50, 50, 50])
  const cloudy = estimate('cloudy', 0, [100, 100, 100])
  expect(bestFirst([cloudy, noForecast, gapsLate, gaps, clearLate])).toEqual([
    clearLate,
    gaps,
    gapsLate,
    noForecast,
    cloudy,
  ])
  expect(isBest([clearLate, gaps])).toBe(false)
})

test('a place whose forecasts disagree is never the best, however early its sun', () => {
  const split = estimate('clear', 0, [0, 60, 20])
  const agreed = estimate('clear', 480_000)
  expect(bestFirst([split, agreed])).toEqual([agreed, split])
  expect(isBest([agreed, split])).toBe(true)
  expect(isBest([split, estimate('gaps', 0)])).toBe(false)
})

test('a located point is kept with about 100 metres, any other point as it was chosen', () => {
  const point = { name: '강남역', lat: 37.497942, lon: 127.027621 }
  expect(keepable({ ...point, located: true })).toMatchObject({ lat: 37.498, lon: 127.028 })
  expect(keepable(point)).toMatchObject({ lat: 37.49794, lon: 127.02762 })
})
