import type { Estimate } from './estimate.svelte'
import { shortDay } from './format'
import type { Notices } from './notices.svelte'
import type { Place } from './places'
import { keepable, recallVisit, store } from './storage'

interface Visited {
  readonly day: string
  readonly firstDay: string
  readonly current: Estimate | null
  readonly notices: Notices
  setDay(day: string): void
  choose(place: Place): void
}

/** A visit that opened nothing leaves the way back to the one before. */
export function keepVisit({ current, day, firstDay }: Visited) {
  const place = current && keepable(current.place)
  if (place || day !== firstDay) store('visit', { day, place })
}

/** Someone who opens the bare address again finds the way back to what they saw last. */
export function offerLastVisit(app: Visited) {
  const last = recallVisit()
  if (!last) return
  const { place } = last
  /** A place is worth another look on a new morning; a day alone is not once it has passed. */
  const isPast = last.day < app.firstDay
  if (isPast && !place) return
  const day = isPast ? app.firstDay : last.day
  const what = place ? `지난번 지점: ${place.name}, ${shortDay(day)}` : `지난번 날짜: ${shortDay(day)}`
  app.notices.tell(what, {
    label: '이어 보기',
    run: () => {
      app.setDay(day)
      if (place) app.choose(place)
    },
  })
}
