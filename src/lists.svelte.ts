import type { Notices } from './notices.svelte'
import { samePlace, spotKey, UNNAMED, type Place } from './places'
import { keepable, onStored, recallPlaces, store } from './storage'

export const REFUSED = '브라우저가 저장을 허용하지 않아 바꾸지 못했습니다. 저장 공간을 확인해\u00a0주세요.'

/** Only the comparison has a limit. */
const FULL = '비교 목록에 네 곳이 있어'

interface Kind {
  key: 'saved' | 'compared'
  cancelled: string
  restored: string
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

  toggle(place: Place): void {
    this.#catchUp()
    if (this.isBorrowed && !this.has(place)) return this.#addToOwn(place)
    const at = this.#indexOf(place)
    if (at < 0) {
      this.#insert(keepable(place), this.#kind.newestFirst ? 0 : this.places.length)
      return
    }
    const removed = this.places[at]
    if (!this.#keep(this.places.toSpliced(at, 1))) return
    this.#notices.tell(`${place.name} ${this.#kind.cancelled}`, {
      label: '되돌리기',
      about: this.#aboutOf(removed),
      done: `${place.name} ${this.#kind.restored}`,
      again: `이제 ${place.name} 비교를 되돌릴 수\u00a0있습니다.`,
      run: () => {
        this.#catchUp()
        if (!this.has(removed) && this.places.length >= this.#kind.limit) {
          return `${FULL} 되돌리지 못했습니다. 한 곳을 빼면 되돌릴 수\u00a0있습니다.`
        }
        if (!this.#insert(removed, at)) return REFUSED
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
    const before = this.#stored
    if (!store(this.#kind.key, this.places)) return this.#notices.tell(REFUSED)
    this.#notices.withdraw(`${this.#kind.key} `)
    this.isBorrowed = false
    this.#changed()
    if (!before.length) return
    this.#notices.tell('내 목록을 공유받은 목록으로 바꾸었습니다.', {
      label: '되돌리기',
      about: `${this.#kind.key} whole`,
      done: '내 목록을 되돌렸습니다.',
      run: () => (this.#keep(before) ? undefined : REFUSED),
    })
  }

  /** Shows the own list; the shared one stays one press away, from any other view too. */
  showOwn(open: () => void) {
    const shared = this.places
    this.giveBack()
    this.#notices.tell('내 목록입니다.', {
      label: '공유받은 목록 보기',
      about: `${this.#kind.key} shared`,
      done: '공유받은 목록입니다.',
      run: () => {
        this.borrow(shared)
        this.#changed()
        open()
      },
    })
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
    const own = this.#stored
    const isIn = own.some((other) => samePlace(other, keepable(place)))
    if (!isIn && own.length >= this.#kind.limit) {
      return this.#notices.tell(`내 ${FULL} 넣지 못했습니다.`)
    }
    this.giveBack()
    if (!isIn && !this.#insert(keepable(place), this.places.length)) return
    this.#notices.tell(`${place.name} ${isIn ? '이미 내 목록에 있습니다.' : '내 목록에 넣었습니다.'}`)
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

  #insert(place: Place, at: number): boolean {
    this.#notices.withdraw(this.#aboutOf(place))
    if (this.has(place)) return true
    return this.places.length < this.#kind.limit && this.#keep(this.places.toSpliced(at, 0, place))
  }

  #indexOf(place: Place) {
    return this.places.findIndex((other) => samePlace(other, keepable(place)))
  }

  #aboutOf({ lat, lon }: Place) {
    return `${this.#kind.key} ${lat},${lon};`
  }
}
