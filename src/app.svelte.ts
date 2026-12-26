import { hashFor, readAddress, type Tab } from './address'
import type { Point } from './core/geo'
import { inSouthKorea } from './core/korea'
import { estimateFor, renew, type Estimate } from './estimate.svelte'
import { coordinates, dayLabel, nextSunriseDay, shortDay } from './format'
import { EVERYTHING, type Entry, type Listing } from './listing'
import { PlaceList } from './lists.svelte'
import { Notices } from './notices.svelte'
import { matching, samePlace, settled, SPOTS, UNNAMED, type Place, type Spot } from './places'
import {
  hasBegun,
  keepable,
  pointKey,
  recallForTab,
  recallPlaces,
  store,
  storeForTab,
  wantsBestFirst,
} from './storage'
import { time } from './time.svelte'

export const MAX_COMPARED = 4
const MAX_RECENT = 5
/** A position less certain than this may lie behind another ridge. */
const PRECISE_M = 200
const ONLY_KOREA = '국내 지점만 계산합니다. 한국 안에서 다시 골라\u00a0주세요.'

class App {
  day = $state(nextSunriseDay(Date.now()))
  listing = $state<Listing>({ ...EVERYTHING })
  current = $state.raw<Estimate | null>(null)
  /** The saved list in the order of the comparison instead of the newest first. */
  bestSavedFirst = $state(wantsBestFirst())
  recent = $state.raw<Place[]>(recallPlaces('recent'))
  readonly notices = new Notices()
  readonly saved = new PlaceList(
    { key: 'saved', cancelled: '저장을 취소했습니다.', restored: '저장을 되돌렸습니다.', limit: Infinity, newestFirst: true },
    this.notices,
  )
  readonly comparison = new PlaceList(
    { key: 'compared', cancelled: '비교를 취소했습니다.', restored: '비교를 되돌렸습니다.', limit: MAX_COMPARED, newestFirst: false },
    this.notices,
    () => history.replaceState(history.state, '', this.#hash),
  )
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
  /** False where the browser cannot draw the map, so nothing offers it. */
  hasMap = $state(true)
  /** How far the list below the head is scrolled, whether or not the head scrolls along. */
  readTo = 0
  #entry: Entry = { id: 0, depth: 0, listing: EVERYTHING, scroll: 0, row: null }
  #left = new Map<number, Entry>()
  /** Where each tab was left, so changing between them loses neither the place nor the search. */
  #lists = new Map<Tab, Entry>()

  readonly firstDay = $derived(nextSunriseDay(time.now))
  readonly spots = $derived.by(() => {
    const { tab, query, region, kind } = this.listing
    if (tab !== 'spots') return SPOTS as Spot[]
    return matching(SPOTS as Spot[], query).filter(
      (spot) => (!region || spot.region === region) && (!kind || spot.kind === kind),
    )
  })
  /** A query that no spot answers leaves the map as it is, because it may name another place. */
  readonly mapSpots = $derived(this.spots.length || !this.listing.query ? this.spots : (SPOTS as Spot[]))
  readonly isFiltered = $derived(this.mapSpots.length < SPOTS.length)
  readonly isNarrowed = $derived(this.listing.region !== '' || this.listing.kind !== '')
  readonly compared = $derived(this.comparison.places.map((place) => estimateFor(place, this.day)))
  readonly savedEstimates = $derived(this.saved.places.map((place) => estimateFor(place, this.day)))
  readonly title = $derived.by(() => {
    if (this.current) return `${this.current.place.name}, ${dayLabel(this.day)} 해돋이`
    const { tab, query } = this.listing
    if (tab === 'saved') return '저장한 지점 - 해돋이'
    if (tab === 'compare') return '지점 비교 - 해돋이'
    return settled(query) ? `${query.trim()} 찾기 - 해돋이` : '해돋이가 보일까요? - 해돋이'
  })

  constructor() {
    history.scrollRestoration = 'manual'
    this.#restore(history.state, true)
    addEventListener('popstate', ({ state }) => {
      this.#remember()
      this.#restore(state, false)
    })
    addEventListener('pagehide', () => storeForTab('left', this.#remember()))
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
    this.saved.rename(current.place, name)
    this.comparison.rename(current.place, name)
    current.place = { ...current.place, name }
    history.replaceState(history.state, '', this.#hash)
  }

  get needsName() {
    return this.current?.place.name === UNNAMED
  }

  chooseResult(place: Place, row: string) {
    this.choose(place, row)
    if (place.located) return
    const others = this.recent.filter((other) => !samePlace(other, place))
    this.recent = [keepable(place), ...others].slice(0, MAX_RECENT)
    store('recent', this.recent)
  }

  forgetRecent() {
    const before = this.recent
    const set = (places: Place[]) => {
      this.recent = places
      store('recent', places)
    }
    set([])
    this.notices.tell('최근에 찾은 지점을 지웠습니다.', { label: '되돌리기', run: () => set([...this.recent, ...before.filter((old) => !this.recent.some((one) => samePlace(one, old)))].slice(0, MAX_RECENT)), done: '최근에 찾은 지점을 되돌렸습니다.' })
  }

  /** The same search without region and kind. */
  widen() {
    this.listing = { ...this.listing, region: '', kind: '' }
  }

  show(tab: Tab) {
    if (tab === this.listing.tab && !this.current) return
    this.#leave(null)
    this.#openList(tab)
  }

  back() {
    if (this.#entry.depth > 0) history.back()
    else this.close()
  }

  /** From a place straight to the list, however many places were opened on the way. */
  close() {
    this.#leave(null)
    this.#openList(this.listing.tab)
  }

  #openList(tab: Tab) {
    const kept = this.#lists.get(tab)
    this.current = null
    this.listing = kept ? { ...kept.listing } : { ...EVERYTHING, tab }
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
    const { tab } = this.listing
    const rows = tab === 'saved' ? this.savedEstimates : tab === 'compare' ? this.compared : []
    renew(this.current ? [this.current] : rows, withFailed)
  }

  /** What a shared link opens. A position of the device stays here. */
  get address() {
    const shared = this.comparison.places.filter(({ located }) => !located)
    return location.origin + location.pathname + this.#hashWith(shared)
  }

  get #hash() {
    return this.#hashWith(this.comparison.places)
  }

  #hashWith(compared: Place[]) {
    return hashFor({ day: this.day, place: this.current?.place ?? null, tab: this.listing.tab, compared })
  }

  #remember(row = this.#entry.row): Entry {
    const listing = $state.snapshot(this.listing)
    /** Read now, because the last scroll event may still be on its way. */
    const scroll = this.scroller ? this.scroller.scrollTop - this.headAbove : this.readTo
    const entry = { ...this.#entry, listing, scroll, row }
    entry.located = this.current?.place.located
    this.#left.set(entry.id, entry)
    if (!this.current) this.#lists.set(listing.tab, entry)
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
    this.listing = { ...EVERYTHING, tab: address.tab ?? 'spots', ...entry?.listing }
    if (first || !entry) {
      this.#restoreDay(address.day)
      if (address.tab === 'compare') this.#receiveComparison(address.compared.slice(0, MAX_COMPARED))
    }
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

  /** A shared comparison is only shown while the own one waits. */
  #receiveComparison(places: Place[]) {
    const own = this.comparison.places
    const keys = (list: Place[]) => list.map(pointKey).join()
    if (!places.length || keys(places) === keys(own)) return
    this.comparison.borrow(places)
    if (!own.length) this.comparison.adopt()
  }
}

export const app = new App()
