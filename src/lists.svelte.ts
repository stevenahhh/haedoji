import type { Notices } from './notices.svelte'
import { samePlace, UNNAMED, type Place } from './places'
import { keepable, recallPlaces, store } from './storage'

const REFUSED = '브라우저가 저장을 허용하지 않아 바꾸지 못했습니다. 저장 공간을 확인해 주세요.'

interface Kind {
  key: 'saved' | 'compared'
  cancelled: string
  limit: number
  newestFirst: boolean
}

/** Places kept in this browser. Every removal can be taken back. */
export class PlaceList {
  places = $state.raw<Place[]>([])
  readonly #kind: Kind
  readonly #notices: Notices
  readonly #changed: () => void

  constructor(kind: Kind, notices: Notices, changed: () => void = () => {}) {
    this.#kind = kind
    this.#notices = notices
    this.#changed = changed
    this.places = recallPlaces(kind.key).slice(0, kind.limit)
  }

  get isFull() {
    return this.places.length >= this.#kind.limit
  }

  has(place: Place) {
    return this.#indexOf(place) >= 0
  }

  toggle(place: Place) {
    const at = this.#indexOf(place)
    if (at < 0) return this.#insert(keepable(place), this.#kind.newestFirst ? 0 : this.places.length)
    const removed = this.places[at]
    if (!this.keep(this.places.toSpliced(at, 1))) return
    this.#notices.tell(`${place.name} ${this.#kind.cancelled}`, {
      label: '되돌리기',
      about: this.#aboutOf(removed),
      run: () => this.#insert(removed, at),
    })
  }

  /** Gives a kept point the name that the map found for it later. */
  rename(place: Place, name: string) {
    const at = this.#indexOf(place)
    if (at >= 0 && this.places[at].name === UNNAMED) this.keep(this.places.with(at, { ...this.places[at], name }))
  }

  keep(places: Place[]): boolean {
    const kept = store(this.#kind.key, places)
    if (kept) {
      this.places = places
      this.#changed()
    } else this.#notices.tell(REFUSED)
    return kept
  }

  #insert(place: Place, at: number) {
    this.#notices.withdraw(this.#aboutOf(place))
    if (!this.has(place) && !this.isFull) this.keep(this.places.toSpliced(at, 0, place))
  }

  #indexOf(place: Place) {
    return this.places.findIndex((other) => samePlace(other, keepable(place)))
  }

  #aboutOf({ lat, lon }: Place) {
    return `${this.#kind.key} ${lat},${lon}`
  }
}
