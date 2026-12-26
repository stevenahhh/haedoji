import { modelsDisagree } from './core/verdict'
import type { Estimate, Headline } from './estimate.svelte'

const ORDER: Headline[] = ['clear', 'gaps', 'beyond', 'unknown', 'late', 'cloudy', 'pending', 'failed', 'blocked']

type Ranked = Pick<Estimate, 'place' | 'headline' | 'terrain' | 'clouds' | 'sky'>

/** Calculated times may be some minutes off, so a smaller lead decides nothing. */
const CLEAR_LEAD_MINUTES = 5

/** A late Sun stands right behind the places with the same sky, because it can be seen as surely. */
const rank = ({ headline, sky }: Ranked) =>
  headline === 'late' && sky ? ORDER.indexOf(sky) + 0.5 : ORDER.indexOf(headline)

export const isSplit = ({ clouds }: Ranked) => clouds !== null && modelsDisagree(clouds.models)
const time = ({ terrain }: Ranked) => terrain?.clearTime ?? Infinity

/** Best outlook first, then forecasts that agree, then the earliest Sun. */
export function bestFirst<T extends Ranked>(estimates: T[]): T[] {
  return estimates.toSorted(
    (a, b) =>
      rank(a) - rank(b) ||
      Number(isSplit(a)) - Number(isSplit(b)) ||
      time(a) - time(b),
  )
}

/** True when the first of the sorted places clearly beats the second. */
export function isBest([first, second]: Ranked[]): boolean {
  if (!second || !['clear', 'gaps'].includes(first.headline) || isSplit(first)) return false
  if (first.headline !== second.headline || isSplit(second)) return true
  const isExact = !first.place.approximate && !second.place.approximate
  return isExact && time(second) - time(first) >= CLEAR_LEAD_MINUTES * 60_000
}
