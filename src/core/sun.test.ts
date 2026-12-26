import { describe, expect, test } from 'vitest'
import { EARTH_RADIUS_M, RAD, REFRACTION_K } from './geo'
import { altitudeAtHorizon, koreanMidnight, sunPosition, tableSunrise } from './sun'

const DAY = '2027-01-01'
const minutesOfDay = (ms: number) => (ms - koreanMidnight(DAY)) / 60_000

describe('sunrise against the KASI table for 2027-01-01', () => {
  test.each([
    ['울산간절곶', 35.3597, 129.3616, 7, 31],
    ['포항호미곶', 36.07675, 129.57006, 7, 32],
    ['강릉정동진', 37.6919, 129.033, 7, 39],
    ['성산일출봉', 33.4585, 126.9423, 7, 36],
    ['당진왜목마을', 37.04467, 126.5273, 7, 47],
    ['독도', 37.2421, 131.8647, 7, 26],
    ['감포수중릉', 35.7381, 129.4869, 7, 32],
    ['서울', 37.56667, 126.97833, 7, 47],
  ])('%s', (_name, lat, lon, hour, minute) => {
    const computed = minutesOfDay(tableSunrise({ lat, lon }, DAY))
    expect(Math.abs(computed - (hour * 60 + minute))).toBeLessThan(1)
  })
})

test('the winter sun rises in the south-east and the summer sun in the north-east', () => {
  const point = { lat: 37.5, lon: 127 }
  const azimuth = (day: string) => sunPosition(tableSunrise(point, day), point).azimuth
  expect(azimuth('2027-01-01')).toBeCloseTo(118.8, 0)
  expect(azimuth('2027-06-21')).toBeCloseTo(59.4, 0)
})

test.each([
  [100, 2],
  [400, 4],
  [900, 6],
  [2000, 9],
])('a sea view from %i m brings sunrise forward by about %i minutes, as KASI states', (height, minutes) => {
  const point = { lat: 37.5, lon: 127.5 }
  const dip = -Math.sqrt((2 * height * (1 - REFRACTION_K)) / EARTH_RADIUS_M) / RAD
  const start = tableSunrise(point, DAY)
  let t = start
  while (sunPosition(t, point).altitude > altitudeAtHorizon(dip)) t -= 1000
  expect(Math.round((start - t) / 60_000)).toBe(minutes)
})
