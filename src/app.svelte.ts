import { decodeInBrowser, DistortedCanvasError, TerrainTiles } from './core/dem'
import { fetchClouds, ForecastError, type CloudForecast } from './core/forecast'
import type { Point } from './core/geo'
import { inSouthKorea } from './core/korea'
import { koreanMidnight } from './core/sun'
import { terrainSunrise, type TerrainSunrise } from './core/terrain'
import {
  hasForecast,
  horizonOutlook,
  missesSunrise,
  skyOutlook,
  type SkyOutlook,
} from './core/verdict'
import { minutesBetween, nextSunriseDay } from './format'
import { samePlace, SPOTS, spotsNear, type Place } from './places'

const dem = new TerrainTiles(decodeInBrowser)
const SAVED_KEY = 'haedoji.saved'
const NEARBY_M = 50_000
const NEARBY_SPOTS = 8
export const MAX_COMPARED = 4

export type Cause = 'offline' | 'busy' | 'canvas' | 'failed'
export type Headline = SkyOutlook | 'pending' | 'failed' | 'blocked' | 'late' | 'beyond'

const causeOf = (error: unknown): Cause => {
  if (!navigator.onLine) return 'offline'
  if (error instanceof DistortedCanvasError) return 'canvas'
  return error instanceof ForecastError && error.status === 429 ? 'busy' : 'failed'
}

/** The answer for one place and day. A late response only ever reaches its own estimate. */
export class Estimate {
  readonly place: Place
  readonly day: string
  terrain = $state.raw<TerrainSunrise | null>(null)
  clouds = $state.raw<CloudForecast | null>(null)
  failure = $state.raw<{ part: 'terrain' | 'sky'; cause: Cause } | null>(null)

  constructor(place: Place, day: string) {
    this.place = place
    this.day = day
    void this.load()
  }

  async load() {
    this.failure = null
    try {
      this.terrain ??= await terrainSunrise(dem, this.place, this.day)
    } catch (error) {
      this.failure = { part: 'terrain', cause: causeOf(error) }
      return
    }
    const { clearTime, azimuth } = this.terrain
    if (clearTime === null || !this.covered) return
    try {
      this.clouds = await fetchClouds(this.place, azimuth, this.day, clearTime)
    } catch (error) {
      this.failure = { part: 'sky', cause: causeOf(error) }
    }
  }

  get covered() {
    return hasForecast(this.day, Date.now())
  }

  get headline(): Headline {
    if (this.failure) return 'failed'
    if (!this.terrain) return 'pending'
    if (this.delay === null) return 'blocked'
    if (missesSunrise(this.delay)) return 'late'
    if (!this.covered) return 'beyond'
    return this.clouds ? skyOutlook(this.clouds.models) : 'pending'
  }

  /** Only a sea horizon has a moment of its own that distant cloud can hide. */
  get seaHorizon(): SkyOutlook | null {
    if (!this.clouds || this.terrain?.horizon.ridge.height !== 0) return null
    return horizonOutlook(this.clouds.models)
  }

  /** Minutes between sunrise over a flat horizon and here; negative is earlier. */
  get delay(): number | null {
    if (this.terrain?.clearTime == null) return null
    return minutesBetween(this.terrain.tableTime, this.terrain.clearTime)
  }
}

export interface Suggestion {
  place: Place
  clearTime: number
}

const readSaved = (): Place[] => {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(SAVED_KEY) ?? '[]')
    return Array.isArray(saved) ? saved.filter((p) => p?.name && inSouthKorea(p)) : []
  } catch {
    return []
  }
}

class App {
  day = $state(nextSunriseDay(Date.now()))
  current = $state.raw<Estimate | null>(null)
  /** A message about the last action that has no place of its own on the screen. */
  notice = $state<string | null>(null)
  compared = $state.raw<Estimate[]>([])
  saved = $state.raw<Place[]>(readSaved())
  view = $state<'browse' | 'place' | 'compare'>('browse')

  constructor() {
    this.#restore()
    addEventListener('popstate', () => this.#restore())
  }

  choose(place: Place) {
    if (!inSouthKorea(place)) {
      this.notice = '국내 지점만 계산합니다. 우리나라 안에서 다시 선택해 주세요.'
      return
    }
    this.notice = null
    this.#open(place)
    history.pushState(null, '', this.#hash)
  }

  chooseOnMap(point: Point) {
    const spot = SPOTS.find((candidate) => samePlace(candidate, point))
    this.choose(spot ?? { ...point, name: '선택한 지점' })
  }

  close() {
    this.view = 'browse'
    this.current = null
    history.pushState(null, '', this.#hash)
  }

  setDay(day: string) {
    if (!day || day < nextSunriseDay(Date.now())) return
    this.day = day
    if (this.current) this.current = new Estimate(this.current.place, day)
    this.compared = this.compared.map(({ place }) => new Estimate(place, day))
    history.replaceState(null, '', this.#hash)
  }

  isSaved(place: Place) {
    return this.saved.some((other) => samePlace(other, place))
  }

  toggleSaved({ name, detail, approximate, lat, lon }: Place) {
    const place = { name, detail, approximate, lat, lon }
    this.saved = this.isSaved(place)
      ? this.saved.filter((other) => !samePlace(other, place))
      : [place, ...this.saved]
    localStorage.setItem(SAVED_KEY, JSON.stringify(this.saved))
  }

  isCompared(place: Place) {
    return this.compared.some((other) => samePlace(other.place, place))
  }

  toggleCompared(estimate: Estimate) {
    this.compared = this.isCompared(estimate.place)
      ? this.compared.filter(({ place }) => !samePlace(place, estimate.place))
      : [...this.compared, estimate].slice(0, MAX_COMPARED)
  }

  get #hash() {
    const params = new URLSearchParams({ day: this.day })
    if (this.current) {
      const { name, lat, lon } = this.current.place
      params.set('at', `${lat.toFixed(5)},${lon.toFixed(5)}`)
      params.set('name', name)
    }
    return `#${params}`
  }

  #open(place: Place) {
    this.current = new Estimate(place, this.day)
    this.view = 'place'
  }

  #restore() {
    const params = new URLSearchParams(location.hash.slice(1))
    const day = params.get('day')
    if (day && koreanMidnight(day) >= koreanMidnight(nextSunriseDay(Date.now()))) this.day = day
    const [lat, lon] = (params.get('at') ?? '').split(',').map(Number)
    if (lat && lon && inSouthKorea({ lat, lon })) {
      const spot = SPOTS.find((candidate) => samePlace(candidate, { lat, lon }))
      this.#open(spot ?? { lat, lon, name: params.get('name') ?? '선택한 지점' })
    } else {
      this.current = null
      this.view = 'browse'
    }
  }
}

export const app = new App()

/** Known spots nearby where the terrain lets the Sun through earlier, soonest first. */
export async function earlierNearby({ place, day, terrain }: Estimate): Promise<Suggestion[]> {
  const here = terrain?.clearTime ?? Infinity
  const results = await Promise.all(
    spotsNear(place, NEARBY_M, NEARBY_SPOTS).map(async (spot) => {
      const { clearTime } = await terrainSunrise(dem, spot, day)
      return clearTime !== null && clearTime < here - 60_000 ? [{ place: spot, clearTime }] : []
    }),
  )
  return results.flat().sort((a, b) => a.clearTime - b.clearTime)
}
