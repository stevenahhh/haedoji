import type { Notices } from './notices.svelte'
import { samePlace, type Place } from './places'
import { keepable, recallPlaces, store } from './storage'

const MAX_RECENT = 5
const REFUSED = '브라우저가 저장을 허용하지 않아 바꾸지 못했습니다.'

/** The last places that a search has opened, newest first. */
export class RecentPlaces {
  places = $state.raw<Place[]>(recallPlaces('recent'))
  readonly #notices: Notices

  constructor(notices: Notices) {
    this.#notices = notices
  }

  remember(place: Place) {
    this.#keep([keepable(place), ...this.places.filter((other) => !samePlace(other, place))])
  }

  forget() {
    const before = this.places
    this.#keep([])
    this.#notices.tell('최근에 찾은 지점을 지웠습니다.', {
      label: '되돌리기',
      done: '최근에 찾은 지점을 되돌렸습니다.',
      run: () => {
        const older = before.filter((old) => !this.places.some((one) => samePlace(one, old)))
        return this.#keep([...this.places, ...older]) ? undefined : REFUSED
      },
    })
  }

  #keep(places: Place[]): boolean {
    this.places = places.slice(0, MAX_RECENT)
    return store('recent', this.places)
  }
}
