import { SvelteMap } from 'svelte/reactivity'
import { decodeInBrowser, DistortedCanvasError, TerrainTiles } from './core/dem'
import { fetchClouds, fetchSkies, type CloudForecast } from './core/forecast'
import { RequestError, type Limit } from './core/request'
import { terrainSunrise, type TerrainSunrise } from './core/terrain'
import {
  hasForecast,
  horizonOutlook,
  missesSunrise,
  skyOutlook,
  type SkyOutlook,
} from './core/verdict'
import { minutesBetween, shiftDay } from './format'
import { spotsNear, type Place, type Spot } from './places'
import { pointKey } from './storage'
import { time } from './time.svelte'

const dem = new TerrainTiles(decodeInBrowser)
const NEARBY_M = 50_000
const NEARBY_SPOTS = 8
const FRESH_MS = 60 * 60_000
const AT_ONCE = 2

export type Cause = Limit | 'offline' | 'canvas' | 'graphics' | 'failed'
export type Headline = SkyOutlook | 'pending' | 'failed' | 'blocked' | 'late' | 'beyond'

export const causeOf = (error: unknown): Cause => {
  if (!navigator.onLine) return 'offline'
  if (error instanceof DistortedCanvasError) return 'canvas'
  return (error instanceof RequestError && error.limit) || 'failed'
}

interface Suggestion {
  place: Spot
  clearTime: number
}

/** The outlook of the coming mornings at one place, whatever day is chosen. */
interface Mornings {
  readAt: number
  list: Morning[]
}

interface Morning {
  day: string
  clearTime: number
  outlook: SkyOutlook
}

const mornings = new SvelteMap<string, Mornings | Cause | 'pending'>()

/** The answer for one place and day. A late response only ever reaches its own estimate. */
export class Estimate {
  readonly day: string
  place = $state.raw() as Place
  terrain = $state.raw<TerrainSunrise | null>(null)
  clouds = $state.raw<CloudForecast | null>(null)
  failure = $state.raw<{ part: 'terrain' | 'sky'; cause: Cause } | null>(null)
  /** Why the last attempt to read a newer forecast failed, while the older one still stands. */
  outdated = $state.raw<Cause | null>(null)
  loading = $state(false)
  retrying = $state(false)
  nearby = $state.raw<{
    total: number
    checked: number
    found: Suggestion[]
    missed: number
    cause: Cause | null
    done: boolean
  } | null>(null)
  #nearbyRun = 0

  constructor(place: Place, day: string) {
    this.place = place
    this.day = day
  }

  async load() {
    if (this.loading) return
    this.loading = true
    this.failure = null
    try {
      this.terrain ??= await terrainSunrise(dem, this.place, this.day)
      const { clearTime, azimuth } = this.terrain
      if (clearTime !== null && this.covered) {
        this.clouds = await fetchClouds(this.place, azimuth, this.day, clearTime)
        this.outdated = null
      }
    } catch (error) {
      const cause = causeOf(error)
      if (this.clouds) this.outdated = cause
      else this.failure = { part: this.terrain ? 'sky' : 'terrain', cause }
    } finally {
      this.loading = false
    }
  }

  async retry() {
    this.retrying = true
    await this.load()
    this.retrying = false
  }

  get isOld() {
    return this.clouds !== null && time.now - this.clouds.readAt > FRESH_MS
  }

  /** True once the day has come within reach of the forecast after the terrain was done. */
  get lacksClouds() {
    const isIdle = !this.loading && !this.failure
    return isIdle && this.terrain?.clearTime != null && this.covered && !this.clouds
  }

  get covered() {
    return hasForecast(this.day, time.now)
  }

  get headline(): Headline {
    if (!this.terrain) return this.failure ? 'failed' : 'pending'
    if (this.delay === null) return 'blocked'
    /** Under full cloud a later Sun is as hard to see as an early one, so the cloud is the answer. */
    if (missesSunrise(this.delay)) return this.sky === 'cloudy' ? 'cloudy' : 'late'
    if (this.failure) return 'failed'
    if (!this.covered) return 'beyond'
    return this.sky ?? 'pending'
  }

  /** What the forecast says about the moment when the Sun comes over the terrain. */
  get sky(): SkyOutlook | null {
    return this.clouds && skyOutlook(this.clouds.models)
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

  /** Known spots nearby where the terrain lets the Sun through earlier, soonest first. */
  async findNearby() {
    const run = ++this.#nearbyRun
    const here = this.terrain?.clearTime ?? Infinity
    const spots = spotsNear(this.place, NEARBY_M, NEARBY_SPOTS)
    this.nearby = { total: spots.length, checked: 0, found: [], missed: 0, cause: null, done: false }
    await Promise.all(
      spots.map(async (place) => {
        let cause: Cause | null = null
        const clearTime = await terrainSunrise(dem, place, this.day).then(
          (terrain) => terrain.clearTime,
          (error) => void (cause = causeOf(error)),
        )
        if (run !== this.#nearbyRun || !this.nearby) return
        const { total, checked, found, missed } = this.nearby
        const earlier = clearTime != null && clearTime < here - 60_000
        this.nearby = {
          total,
          checked: checked + 1,
          found: earlier
            ? [...found, { place, clearTime }].sort((a, b) => a.clearTime - b.clearTime)
            : found,
          missed: missed + (cause ? 1 : 0),
          cause: this.nearby.cause ?? cause,
          done: false,
        }
      }),
    )
    if (run === this.#nearbyRun && this.nearby) this.nearby = { ...this.nearby, done: true }
  }

  stopNearby() {
    this.#nearbyRun++
    this.nearby = null
  }

  get mornings() {
    return mornings.get(pointKey(this.place)) ?? null
  }

  /** The outlook of every morning that has a forecast, from the given day on. */
  async findClearerDays(first: string) {
    const key = pointKey(this.place)
    mornings.set(key, 'pending')
    try {
      const days: string[] = []
      for (let day = first; hasForecast(day, time.now); day = shiftDay(day, 1)) days.push(day)
      const sunrises = await Promise.all(days.map((day) => terrainSunrise(dem, this.place, day)))
      const visible = days.flatMap((day, i) => {
        const time = sunrises[i].clearTime
        return time === null ? [] : { day, time }
      })
      const skies = visible.length ? await fetchSkies(this.place, visible) : []
      const list = visible.map(({ day, time }, i) => ({
        day,
        clearTime: time,
        outlook: skyOutlook(skies[i]),
      }))
      mornings.set(key, { readAt: Date.now(), list })
    } catch (error) {
      mornings.set(key, causeOf(error))
    }
  }
}

const known = new Map<string, Estimate>()
const waiting: Estimate[] = []
let running = 0

function next() {
  const estimate = running < AT_ONCE ? waiting.shift() : undefined
  if (!estimate) return
  running++
  void estimate.load().finally(() => {
    running--
    next()
  })
  next()
}

function enqueue(estimate: Estimate) {
  if (!waiting.includes(estimate)) waiting.push(estimate)
  next()
}

/** Reads again what is old, incomplete or, on request, what failed. */
export function renew(estimates: (Estimate | null)[], withFailed: boolean) {
  for (const estimate of estimates) {
    if (!estimate) continue
    const isDue = estimate.isOld && (withFailed || !estimate.outdated)
    if (isDue || estimate.lacksClouds || (withFailed && estimate.failure)) enqueue(estimate)
  }
}

/**
 * One estimate per place and day, so going back shows the answer without a new request.
 * Loading starts in a later task because this also runs while Svelte derives a list.
 */
export function estimateFor(place: Place, day: string, urgent = false): Estimate {
  const key = `${pointKey(place)} ${day}`
  const earlier = known.get(key)
  const estimate = earlier ?? new Estimate(place, day)
  known.set(key, estimate)
  queueMicrotask(() => {
    const at = waiting.indexOf(estimate)
    const isUntouched = !earlier || at >= 0 || estimate.lacksClouds
    const isStale = estimate.isOld && !estimate.outdated
    if (!isUntouched && !isStale) return
    if (!urgent) return enqueue(estimate)
    if (at >= 0) waiting.splice(at, 1)
    void estimate.load()
  })
  return estimate
}
