import { hashFor, readAddress } from './address'
import type { Point } from './core/geo'
import { inSouthKorea } from './core/korea'
import { estimateFor, renew, type Cause, type Estimate } from './estimate.svelte'
import { coordinates, dayLabel, nextSunriseDay, shortDay } from './format'
import { EVERYTHING, type Entry, type Listing } from './listing'
import { Notices } from './notices.svelte'
import { matching, samePlace, settled, SPOTS, UNNAMED, type Place, type Spot } from './places'
import {
  hasBegun,
  pointKey,
  recallForTab,
  store,
  storeForTab,
} from './storage'
import { RecentPlaces } from './recent.svelte'
import { time } from './time.svelte'
import { keepVisit, offerLastVisit } from './visit'

/** A position less certain than this may lie behind another ridge. */
const PRECISE_M = 200
const ONLY_KOREA = '국내 지점만 계산합니다. 한국 안에서 다시 골라\u00a0주세요.'

class App {
  day = $state(nextSunriseDay(Date.now()))
  listing = $state<Listing>({ ...EVERYTHING })
  current = $state.raw<Estimate | null>(null)
  readonly notices = new Notices()
  readonly recent = new RecentPlaces(this.notices)
  begun = $state(hasBegun())
  /** What the panel does after a change of view: where to scroll and which row gets the focus. */
  arrival = $state.raw<{ scroll: number; row: string | null; first: boolean }>({
    scroll: 0,
    row: null,
    first: true,
  })
  scroller: HTMLElement | null = null
  /** Height of the head where it scrolls along with the list. */
  headAbove = 0
  /** Without a map nothing offers to press or zoom it. */
  mapFailure = $state<Cause | null>(null)
  readonly hasMap = $derived(this.mapFailure === null)
  /** How far the list below the head is scrolled, whether or not the head scrolls along. */
  readTo = 0
  #entry: Entry = { id: 0, depth: 0, listing: EVERYTHING, scroll: 0, row: null }
  #left = new Map<number, Entry>()
  /** Where the list was left, so a place in between loses neither its position nor the search. */
  #list: Entry | null = null

  readonly firstDay = $derived(nextSunriseDay(time.now))
  readonly spots = $derived.by(() => {
    const { query, region, kind } = this.listing
    return matching(SPOTS as Spot[], query).filter(
      (spot) => (!region || spot.region === region) && (!kind || spot.kind === kind),
    )
  })
  /** A query that no spot answers leaves the map as it is, because it may name another place. */
  readonly mapSpots = $derived(this.spots.length || !this.listing.query ? this.spots : (SPOTS as Spot[]))
  readonly isFiltered = $derived(this.mapSpots.length < SPOTS.length)
  readonly isNarrowed = $derived(this.listing.region !== '' || this.listing.kind !== '')
  readonly title = $derived.by(() => {
    if (this.current) return `${this.current.place.name}, ${dayLabel(this.day)} 해돋이`
    const { query } = this.listing
    return settled(query) ? `${query.trim()} 찾기 - 해돋이` : '해돋이 보기'
  })

  constructor() {
    history.scrollRestoration = 'manual'
    const isNewVisit = !location.hash && !history.state && recallForTab('left') === null
    this.#restore(history.state, true)
    addEventListener('popstate', ({ state }) => {
      this.#remember()
      this.#restore(state, false)
    })
    if (isNewVisit) offerLastVisit(this)
    addEventListener('pagehide', () => {
      storeForTab('left', this.#remember())
      keepVisit(this)
    })
    addEventListener('online', () => this.#refresh(true))
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) this.#refresh(true)
    })
    setInterval(() => {
      if (!document.hidden) this.#refresh(false)
    }, 60_000)
  }

  choose(place: Place, row: string | null = null) {
    if (!inSouthKorea(place)) {
      this.notices.tell(ONLY_KOREA)
      return
    }
    time.now = Date.now()
    this.notices.settle()
    if (this.current && pointKey(this.current.place) === pointKey(place)) return
    this.#leave(row)
    this.current = estimateFor(place, this.day, true)
    if (!this.begun) this.begun = store('begun', true) || true
    this.#enter()
  }

  chooseOnMap(point: Point) {
    const spot = SPOTS.find((candidate) => samePlace(candidate, point))
    this.choose(spot ?? { ...point, name: UNNAMED, detail: coordinates(point) })
  }

  /** Takes the exact position for the calculation and shows and keeps a coarse one. */
  chooseLocated({ lat, lon }: Point, accuracy: number) {
    this.choose({
      lat,
      lon,
      name: UNNAMED,
      detail: `현재 위치, ${coordinates({ lat, lon }, 3)}`,
      located: true,
      approximate: accuracy > PRECISE_M,
    })
  }

  /** The map knows the names around a point that was only tapped. */
  nameChosen(name: string) {
    const { current } = this
    if (!current || !this.needsName) return
    current.place = { ...current.place, name }
    history.replaceState(history.state, '', this.#hash)
  }

  get needsName() {
    return this.current?.place.name === UNNAMED
  }

  chooseResult(place: Place, row: string) {
    this.choose(place, row)
    if (place.located) return
    this.recent.remember(place)
  }

  /** The same search without region and kind. */
  widen() {
    this.listing = { ...this.listing, region: '', kind: '' }
  }

  back() {
    if (this.#entry.depth > 0) history.back()
    else this.close()
  }

  /** From a place straight to the list, however many places were opened on the way. */
  close() {
    this.#leave(null)
    const kept = this.#list
    this.current = null
    this.listing = kept ? { ...kept.listing } : { ...EVERYTHING }
    this.#enter(kept?.scroll, kept?.row)
  }

  setDay(day: string) {
    if (!day || day < this.firstDay) return
    this.day = day
    if (this.current) this.current = estimateFor(this.current.place, day, true)
    history.replaceState(history.state, '', this.#hash)
  }

  /** Reads old forecasts again and leaves a day that is over. */
  #refresh(withFailed: boolean) {
    time.now = Date.now()
    if (this.day < this.firstDay) {
      this.setDay(this.firstDay)
      this.notices.tell(`날짜가 지나 ${shortDay(this.day)} 해돋이로 바꾸었습니다.`)
    }
    renew(this.current ? [this.current] : [], withFailed)
  }

  /** What a shared link opens. A position of the device stays here. */
  get address() {
    return location.origin + location.pathname + this.#hash
  }

  get #hash() {
    return hashFor({ day: this.day, place: this.current?.place ?? null })
  }

  #remember(row = this.#entry.row): Entry {
    const listing = $state.snapshot(this.listing)
    /** Read now, because the last scroll event may still be on its way. */
    const scroll = this.scroller ? this.scroller.scrollTop - this.headAbove : this.readTo
    const entry = { ...this.#entry, listing, scroll, row }
    entry.located = this.current?.place.located
    this.#left.set(entry.id, entry)
    if (!this.current) this.#list = entry
    this.#entry = entry
    return entry
  }

  #write(entry: Entry) {
    history.replaceState(entry, '', this.#hash)
  }

  #leave(row: string | null) {
    this.#write(this.#remember(row))
  }

  #enter(scroll = 0, row: string | null = null) {
    const { id, depth } = this.#entry
    const newest = Math.max(id, ...this.#left.keys())
    const listing = $state.snapshot(this.listing)
    const located = this.current?.place.located
    this.#entry = { id: newest + 1, depth: depth + 1, listing, scroll, row, located }
    history.pushState(this.#entry, '', this.#hash)
    this.arrival = { scroll, row, first: false }
  }

  #restore(state: Entry | null, first: boolean) {
    time.now = Date.now()
    const left = first ? (recallForTab('left') as Entry | null) : this.#left.get(state?.id ?? -1)
    const entry = left && left.id === state?.id ? left : state
    const address = readAddress()
    const id = first ? 0 : Math.max(this.#entry.id, ...this.#left.keys()) + 1
    this.#entry = entry ?? { id, depth: 0, listing: EVERYTHING, scroll: 0, row: null }
    this.listing = { ...EVERYTHING, ...entry?.listing }
    if (first || !entry) this.#restoreDay(address.day)
    if (address.isAbroad) this.notices.tell(ONLY_KOREA)
    const place = address.place && { ...address.place, located: entry?.located }
    this.current = place && estimateFor(place, this.day, true)
    this.#write(this.#entry)
    this.arrival = { scroll: this.#entry.scroll, row: this.#entry.row, first }
  }

  #restoreDay(day: string | null) {
    if (!day) return
    if (day >= this.firstDay) this.day = day
    else this.notices.tell(`${shortDay(day)}은 지났습니다. ${shortDay(this.day)} 해돋이를 보여 드립니다.`)
  }
}

export const app = new App()
