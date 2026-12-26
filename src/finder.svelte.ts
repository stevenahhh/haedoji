import { app } from './app.svelte'
import { causeOf, type Cause } from './estimate.svelte'
import { focusAfter } from './focus'
import { settled, type Place } from './places'
import { searchOnRequest, searchPlaces } from './search'

const TYPING_PAUSE_MS = 400
const LIMIT_MS = 10_000
export const MIN_LETTERS = 2

/** Looks up names and addresses beyond the known spots while the query is typed. */
class Finder {
  found = $state.raw<Place[] | null>(null)
  failure = $state<Cause | null>(null)
  searching = $state(false)
  focused = $state(false)
  #query = ''
  #timer: ReturnType<typeof setTimeout> | undefined
  #request: AbortController | null = null
  #asksAll = false

  /** Results stay with their query, so coming back to it finds the same list. */
  follow(query: string) {
    if (settled(query) === this.#query) return
    this.#query = settled(query)
    this.#stop()
    if (this.#query.length < MIN_LETTERS) return
    this.searching = true
    this.#timer = setTimeout(() => void this.#ask([searchPlaces]), TYPING_PAUSE_MS)
  }

  /** The second source only takes requests that a person makes on purpose, such as Enter. */
  async searchNow() {
    this.follow(app.listing.query)
    if (this.#query.length < MIN_LETTERS || this.#asksAll) return
    let isCurrent = true
    const answer = this.found?.length ? Promise.resolve(true) : this.#askAll()
    await focusAfter(answer.then((done) => (isCurrent = done)), () =>
      isCurrent ? document.querySelector<HTMLElement>('[data-results] .row, [data-results] .message') : null,
    )
  }

  #askAll(): Promise<boolean> {
    this.#stop()
    this.searching = true
    this.#asksAll = true
    return this.#ask([searchPlaces, searchOnRequest])
  }

  /** Asks one source after the other until one knows the place. False when a newer request took over. */
  async #ask(sources: (typeof searchPlaces)[]): Promise<boolean> {
    const request = new AbortController()
    this.#request = request
    let found: Place[] | null = null
    let failure: Cause | null = null
    for (const source of sources) {
      try {
        const signal = AbortSignal.any([request.signal, AbortSignal.timeout(LIMIT_MS)])
        found = await source(this.#query, signal)
      } catch (error) {
        failure = causeOf(error)
      }
      if (this.#request !== request) return false
      if (found?.length) break
    }
    this.found = found
    this.failure = found ? null : failure
    this.searching = false
    this.#asksAll = false
    return true
  }

  #stop() {
    clearTimeout(this.#timer)
    this.#request?.abort()
    this.#request = null
    this.found = null
    this.failure = null
    this.searching = false
    this.#asksAll = false
  }
}

export const finder = new Finder()
