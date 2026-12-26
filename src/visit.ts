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

/** What was open when the visit ended; the plain start needs no way back. */
export function keepVisit({ current, day, firstDay }: Visited) {
  const place = current && keepable(current.place)
  store('visit', place || day !== firstDay ? { day, place } : null)
}

/** Someone who opens the bare address again finds the way back to what they saw last. */
export function offerLastVisit(app: Visited) {
  const last = recallVisit()
  if (!last || last.day < app.firstDay) return
  const { day, place } = last
  app.notices.tell(`지난번에는 ${place ? `${place.name}의 ` : ''}${shortDay(day)} 해돋이를 확인했습니다.`, {
    label: '이어 보기',
    run: () => {
      app.setDay(day)
      if (place) app.choose(place)
    },
  })
}
