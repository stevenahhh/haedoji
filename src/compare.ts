import type { Estimate, Headline } from './estimate.svelte'

const ORDER: Headline[] = ['clear', 'gaps', 'beyond', 'unknown', 'cloudy', 'late', 'pending', 'failed', 'blocked']

type Ranked = Pick<Estimate, 'headline' | 'terrain'>

/** True when the first place beats the second by its outlook or by a whole minute. */
export function isBest([first, second]: Ranked[]): boolean {
  if (!second || !['clear', 'gaps'].includes(first.headline)) return false
  if (first.headline !== second.headline) return true
  const [a, b] = [first, second].map(({ terrain }) => Math.round((terrain?.clearTime ?? 0) / 60_000))
  return a < b
}

/** Best outlook first, then the earliest Sun. */
export function bestFirst<T extends Ranked>(estimates: T[]): T[] {
  const time = ({ terrain }: Ranked) => terrain?.clearTime ?? Infinity
  return estimates.toSorted(
    (a, b) => ORDER.indexOf(a.headline) - ORDER.indexOf(b.headline) || time(a) - time(b),
  )
}
