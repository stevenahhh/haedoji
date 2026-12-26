export type Stop = 'peek' | 'half' | 'full'

export const STOPS = ['peek', 'half', 'full'] as const
const TAP_PX = 6
const FLICK_PX_PER_MS = 0.5

/** Longer ago than this, the last movement says nothing about the speed at the end. */
const REST_MS = 80

/** Dragging the bottom sheet by its head, from wherever it stands at that moment. */
export class SheetDrag {
  height = $state<number | null>(null)
  #start: { y: number; height: number } | null = null
  #last = { y: 0, at: 0 }
  #speed = 0
  #hasMoved = false
  readonly #element: () => HTMLElement | undefined
  readonly #settle: (height: number, direction: -1 | 0 | 1) => void

  constructor(
    element: () => HTMLElement | undefined,
    settle: (height: number, direction: -1 | 0 | 1) => void,
  ) {
    this.#element = element
    this.#settle = settle
  }

  /** A sheet that is still moving stops under the finger. */
  begin({ target, clientY, timeStamp }: PointerEvent, sheet: HTMLElement) {
    if ((target as HTMLElement).closest('input, select')) return
    const { height } = sheet.getBoundingClientRect()
    if (sheet.getAnimations().length) this.height = height
    this.#start = { y: clientY, height }
    this.#last = { y: clientY, at: timeStamp }
    this.#speed = 0
    this.#hasMoved = false
  }

  move({ clientY, timeStamp, pointerId, buttons }: PointerEvent) {
    if (!this.#start) return
    if (!buttons) return this.cancel()
    const moved = clientY - this.#start.y
    if (!this.#hasMoved && Math.abs(moved) < TAP_PX) return
    if (!this.#hasMoved) this.#element()?.setPointerCapture(pointerId)
    this.#hasMoved = true
    this.#speed = (clientY - this.#last.y) / Math.max(1, timeStamp - this.#last.at)
    this.#last = { y: clientY, at: timeStamp }
    this.height = this.#start.height - moved
  }

  end({ timeStamp }: PointerEvent) {
    if (this.#hasMoved && this.height !== null) {
      const isFlick = timeStamp - this.#last.at < REST_MS && Math.abs(this.#speed) > FLICK_PX_PER_MS
      this.#settle(this.height, isFlick ? (this.#speed > 0 ? -1 : 1) : 0)
      this.#swallowClick()
    }
    this.cancel()
  }

  cancel() {
    this.#start = null
    this.#hasMoved = false
    this.height = null
  }

  /** The click that ends a drag belongs to the drag and not to the control under it. */
  #swallowClick() {
    const element = this.#element()
    const swallow = (event: Event) => {
      event.stopPropagation()
      event.preventDefault()
    }
    element?.addEventListener('click', swallow, { capture: true, once: true })
    setTimeout(() => element?.removeEventListener('click', swallow, { capture: true }))
  }
}
