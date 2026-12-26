export interface Notice {
  text: string
  /** `about` names what the action would bring back, so it can be withdrawn. */
  action?: { label: string; about?: string; run: () => void }
}

const UNDO_STEPS = 3

/** What the last actions have to say. Steps that can be taken back wait under a newer message. */
export class Notices {
  #list = $state.raw<Notice[]>([])
  #returnFocus: HTMLElement | null = null

  get current(): Notice | null {
    return this.#list[0] ?? null
  }

  tell(text: string, action?: Notice['action']) {
    this.#returnFocus = document.activeElement as HTMLElement | null
    this.#list = [{ text, action }, ...this.#undoable].slice(0, UNDO_STEPS)
  }

  /** A new view makes plain messages stale, but not the chance to take something back. */
  settle() {
    this.#list = this.#undoable
  }

  withdraw(about: string) {
    this.#list = this.#list.filter(({ action }) => action?.about !== about)
  }

  act() {
    const [notice, ...rest] = this.#list
    this.#list = rest
    notice?.action?.run()
  }

  dismiss() {
    this.#list = this.#list.slice(1)
    if (this.#returnFocus?.isConnected) this.#returnFocus.focus()
  }

  get #undoable() {
    return this.#list.filter(({ action }) => action)
  }
}
