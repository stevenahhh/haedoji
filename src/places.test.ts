import { expect, test } from 'vitest'
import { newYearAfter, nextSunriseDay } from './format'
import { matching, similarSpots, SPOTS } from './places'

const names = (query: string) => matching(SPOTS, query).map(({ name }) => name)

test('a half typed syllable already finds the spot', () => {
  expect(names('간저')[0]).toMatch(/^간절곶/)
  expect(names('해맞ㅇ')).toEqual(names('해맞'))
  expect(names('ㅋ')).toHaveLength(SPOTS.length)
})

test('names that start with the query come before names that contain it', () => {
  const found = names('일출')
  const firstInside = found.findIndex((name) => !name.startsWith('일출'))
  expect(firstInside).toBeGreaterThan(0)
  expect(found.slice(firstInside).every((name) => !name.startsWith('일출'))).toBe(true)
})

test('a region finds its spots', () => {
  const inUlsan = SPOTS.filter(({ region }) => region === '울산')
  expect(matching(SPOTS, '울산')).toEqual(expect.arrayContaining(inUlsan))
})

test('a slip of the finger offers the spot that was meant', () => {
  expect(similarSpots('정동잔').some(({ name }) => name.startsWith('정동진'))).toBe(true)
  expect(similarSpots('가나다라마바사')).toEqual([])
})

test('a summer sunrise that is over is not offered again', () => {
  expect(nextSunriseDay(Date.parse('2026-06-21T04:30:00+09:00'))).toBe('2026-06-21')
  expect(nextSunriseDay(Date.parse('2026-06-21T06:00:00+09:00'))).toBe('2026-06-22')
})

test.each([
  ['2026-12-31T09:00:00+09:00', '2027-01-01'],
  ['2027-01-01T06:00:00+09:00', '2027-01-01'],
  ['2027-01-02T06:00:00+09:00', '2028-01-01'],
])('at %s the next New Year is %s', (now, expected) => {
  expect(newYearAfter(nextSunriseDay(Date.parse(now)))).toBe(expected)
})
