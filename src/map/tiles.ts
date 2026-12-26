import { app } from '../app.svelte'

/** A single lost tile shows as a gap that the next move fills. */
const TOO_MANY = 4

/** Tells once per view that parts of the map are missing, in the place of all other notices. */
export class TileWatch {
  #misses = 0
  #toldFor: unknown = null
  readonly #retry: () => void

  constructor(retry: () => void) {
    this.#retry = retry
  }

  reset() {
    this.#misses = 0
    this.#toldFor = null
  }

  move() {
    this.#misses = 0
  }

  miss() {
    this.#misses++
    if (this.#misses < TOO_MANY || this.#toldFor === app.arrival) return
    this.#toldFor = app.arrival
    app.notices.tell('지도 일부를 불러오지 못했습니다.', { label: '다시 시도', run: this.#retry })
  }
}
