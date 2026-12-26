import type { Notices } from './notices.svelte'
import { samePlace, spotKey, UNNAMED, type Place } from './places'
import { keepable, onStored, recallPlaces, store } from './storage'

const REFUSED = '브라우저가 저장을 허용하지 않아 바꾸지\u00a0못했습니다. 저장 공간을 확인해\u00a0주세요.'

interface Kind {
  key: 'saved' | 'compared'
  cancelled: string
  restored: string
  /** Why a place cannot come back at this moment. */
  noRoom: string
  limit: number
  newestFirst: boolean
}

/** Places kept in this browser, the same in every open tab. Every removal can be taken back. */
export class PlaceList {
  places = $state.raw<Place[]>([])
  /** A list from someone else is only shown; the own one stays stored until it is replaced. */
  isBorrowed = $state(false)
  /** The place that was brought back last, for the list to show it. */
  restored = $state.raw<{ row: string } | null>(null)
  readonly #kind: Kind
  readonly #notices: Notices
  readonly #changed: () => void

  constructor(kind: Kind, notices: Notices, changed: () => void = () => {}) {
    this.#kind = kind
    this.#notices = notices
    this.#changed = changed
    this.places = this.#stored
    onStored(kind.key, () => {
      if (this.isBorrowed) return
      this.places = this.#stored
      changed()
    })
  }

  /** Whether another place still fits into the own list. */
  get isFull() {
    return (this.isBorrowed ? this.#stored : this.places).length >= this.#kind.limit
  }

  has(place: Place) {
    return this.#indexOf(place) >= 0
  }

  toggle(place: Place) {
    this.#catchUp()
    if (this.isBorrowed && !this.has(place)) return this.#addToOwn(place)
    const at = this.#indexOf(place)
    if (at < 0) return this.#insert(keepable(place), this.#kind.newestFirst ? 0 : this.places.length)
    const removed = this.places[at]
    if (!this.#keep(this.places.toSpliced(at, 1))) return
    this.#notices.tell(`${place.name} ${this.#kind.cancelled}`, {
      label: '되돌리기',
      about: this.#aboutOf(removed),
      done: `${place.name} ${this.#kind.restored}`,
      run: () => {
        this.#catchUp()
        if (!this.has(removed) && this.places.length >= this.#kind.limit) return this.#kind.noRoom
        this.#insert(removed, at)
        this.restored = { row: spotKey(removed) }
      },
    })
  }

  /** Gives a kept point the name that the map found for it later. */
  rename(place: Place, name: string) {
    const at = this.#indexOf(place)
    if (at >= 0 && this.places[at].name === UNNAMED) this.#keep(this.places.with(at, { ...this.places[at], name }))
  }

  borrow(places: Place[]) {
    this.isBorrowed = true
    this.places = places
  }

  /** Makes the shown list the own one. */
  adopt() {
    this.isBorrowed = false
    this.#keep(this.places)
  }

  /** Steps back in a borrowed list mean nothing for the own one. */
  giveBack() {
    this.#notices.withdraw(`${this.#kind.key} `)
    this.isBorrowed = false
    this.places = this.#stored
    this.#changed()
  }

  /** What someone adds is meant for the own list, also while another one is shown. */
  #addToOwn(place: Place) {
    this.giveBack()
    if (!this.has(place)) this.#insert(keepable(place), this.places.length)
    this.#notices.tell(`${place.name} 내 목록에 넣었습니다.`)
  }

  get #stored() {
    return recallPlaces(this.#kind.key).slice(0, this.#kind.limit)
  }

  /** Another tab may have changed the list since it was read. */
  #catchUp() {
    if (!this.isBorrowed) this.places = this.#stored
  }

  #keep(places: Place[]): boolean {
    const kept = this.isBorrowed || store(this.#kind.key, places)
    if (kept) {
      this.places = places
      this.#changed()
    } else this.#notices.tell(REFUSED)
    return kept
  }

  #insert(place: Place, at: number) {
    this.#notices.withdraw(this.#aboutOf(place))
    if (!this.has(place) && this.places.length < this.#kind.limit) this.#keep(this.places.toSpliced(at, 0, place))
  }

  #indexOf(place: Place) {
    return this.places.findIndex((other) => samePlace(other, keepable(place)))
  }

  #aboutOf({ lat, lon }: Place) {
    return `${this.#kind.key} ${lat},${lon};`
  }
}
