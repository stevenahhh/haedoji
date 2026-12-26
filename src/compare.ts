import { modelsDisagree } from './core/verdict'
import type { Estimate, Headline } from './estimate.svelte'

const ORDER: Headline[] = ['clear', 'gaps', 'beyond', 'unknown', 'cloudy', 'late', 'pending', 'failed', 'blocked']

type Ranked = Pick<Estimate, 'headline' | 'terrain' | 'clouds'>

const isSplit = ({ clouds }: Ranked) => clouds !== null && modelsDisagree(clouds.models)
const time = ({ terrain }: Ranked) => terrain?.clearTime ?? Infinity
const minute = (place: Ranked) => Math.round(time(place) / 60_000)

/** Best outlook first, then forecasts that agree, then the earliest Sun. */
export function bestFirst<T extends Ranked>(estimates: T[]): T[] {
  return estimates.toSorted(
    (a, b) =>
      ORDER.indexOf(a.headline) - ORDER.indexOf(b.headline) ||
      Number(isSplit(a)) - Number(isSplit(b)) ||
      time(a) - time(b),
  )
}

/** True when the first of the sorted places clearly beats the second. */
export function isBest([first, second]: Ranked[]): boolean {
  if (!second || !['clear', 'gaps'].includes(first.headline) || isSplit(first)) return false
  return first.headline !== second.headline || isSplit(second) || minute(first) < minute(second)
}
