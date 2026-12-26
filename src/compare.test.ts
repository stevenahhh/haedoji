import { expect, test } from 'vitest'
import { bestFirst } from './compare'
import type { Headline } from './estimate.svelte'
import { keepable } from './storage'

const estimate = (headline: Headline, clearTime: number | null) => ({
  headline,
  terrain: { clearTime } as Parameters<typeof bestFirst>[0][number]['terrain'],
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
    gaps,
    cloudy,
    late,
    blocked,
  ])
})

test('a located point is kept with about 100 metres, any other point as it was chosen', () => {
  const point = { name: '강남역', lat: 37.497942, lon: 127.027621 }
  expect(keepable({ ...point, located: true })).toMatchObject({ lat: 37.498, lon: 127.028 })
  expect(keepable(point)).toMatchObject({ lat: 37.49794, lon: 127.02762 })
})
