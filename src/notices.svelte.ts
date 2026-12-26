export interface Notice {
  text: string
  action?: {
    label: string
    /** Names what the action would bring back, so it can be withdrawn. */
    about?: string
    /** Answers with a reason when it was not possible; the chance to try again then stays. */
    run: () => string | void
    /** What has happened once the action is taken; only a step back has it, and only such a step waits. */
    done?: string
  }
}

/** What the last actions have to say. Steps that can be taken back wait under a newer message. */
export class Notices {
  #list = $state.raw<Notice[]>([])
  #returnFocus: HTMLElement | null = null

  get current(): Notice | null {
    return this.#list[0] ?? null
  }

  /** How many steps can be taken back one after the other. */
  get steps() {
    return this.#undoable.length
  }

  tell(text: string, action?: Notice['action']) {
    this.#returnFocus = document.activeElement as HTMLElement | null
    this.#list = [{ text, action }, ...this.#undoable]
  }

  /** A new view makes plain messages stale, but not the chance to take something back. */
  settle() {
    this.#list = this.#undoable
  }

  /** Takes back what is offered about one place, or about a whole list by the beginning of its name. */
  withdraw(about: string) {
    this.#list = this.#list.filter(({ action }) => !action?.about?.startsWith(about))
  }

  act() {
    const [notice, ...rest] = this.#list
    this.#list = rest
    const refusal = notice?.action?.run()
    if (refusal) {
      this.#list = [{ ...notice, text: refusal }, ...this.#list]
      return
    }
    const done = notice?.action?.done
    if (!done) return
    const [next, ...others] = this.#list
    if (next?.action) this.#list = [{ ...next, text: `${done} ${next.text}` }, ...others]
    else this.#list = [{ text: done }]
  }

  dismiss() {
    this.#list = []
    if (this.#returnFocus?.isConnected) this.#returnFocus.focus()
  }

  get #undoable() {
    return this.#list.filter(({ action }) => action?.done)
  }
}
