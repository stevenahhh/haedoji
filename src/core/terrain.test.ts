import { expect, test } from 'vitest'
import { apparentAngle, type Point } from './geo'
import { terrainSunrise, type ElevationSource } from './terrain'

const DAY = '2027-01-01'
const COAST: Point = { lat: 36, lon: 129 }
const demOf = (height: (point: Point) => number): ElevationSource => ({
  elevation: async (point) => height(point),
})

test('a 3,000 m peak 100 km away stands at 1.21 degrees plus refraction (Patat 2011)', () => {
  const refraction = (2.3 * 100) / 3600
  expect(apparentAngle(3000, 100, 100_000)).toBeCloseTo(1.21 + refraction, 1)
})

test('over open sea the sun appears at the table time', async () => {
  const result = await terrainSunrise(demOf(() => 0), COAST, DAY)
  expect(result.horizon.ridge.height).toBe(0)
  expect(Math.abs(result.clearTime! - result.tableTime)).toBeLessThan(60_000)
})

test('a 500 m ridge 10 km to the south-east delays the sun by about 17 minutes', async () => {
  const ridge = demOf(({ lon }) => (lon > 129.1 && lon < 129.12 ? 500 : 0))
  const result = await terrainSunrise(ridge, COAST, DAY)
  const delay = (result.clearTime! - result.tableTime) / 60_000
  expect(result.horizon.ridge.height).toBe(500)
  expect(delay).toBeGreaterThan(15)
  expect(delay).toBeLessThan(20)
})

test('a wall right in front of the viewer hides the sun for the whole window', async () => {
  const wall = demOf(({ lon }) => (lon > 129.002 && lon < 129.004 ? 1500 : 0))
  const result = await terrainSunrise(wall, COAST, DAY)
  expect(result.clearTime).toBeNull()
})

test('trees next to the viewer are reported and do not move the sunrise', async () => {
  const trees = demOf(({ lon }) => (lon > 129.002 && lon < 129.003 ? 14 : 0))
  const result = await terrainSunrise(trees, COAST, DAY)
  expect(result.horizon.nearObstacle).toBe(true)
  expect(Math.abs(result.clearTime! - result.tableTime)).toBeLessThan(60_000)
})

test('missing elevation data is an error, never an open horizon', async () => {
  const broken: ElevationSource = { elevation: () => Promise.reject(new Error('offline')) }
  await expect(terrainSunrise(broken, COAST, DAY)).rejects.toThrow('offline')
})
