export type Stop = 'peek' | 'half' | 'full'

export const STOPS = ['peek', 'half', 'full'] as const
const TAP_PX = 6
const FLICK_PX_PER_MS = 0.5

const HALF_SHARE = 0.56
/** On a short phone the middle size still shows the beginning of a list. */
const LIST_PX = 230
const LIST_SHARE = 0.66
/** The sheet grows to show marked content whole, but not where even this much height cannot do it. */
const FIT_SHARE = 0.78
/** Room for the fade at the end of the sheet. */
const FIT_REST = 28

/** The middle size: half of the window, or more where a list or marked content needs it. */
export function middleHeight(windowHeight: number, head: number, view: string, fit: number): number {
  const isList = view === 'spots' || view === 'saved'
  const list = isList ? Math.min(head + LIST_PX, windowHeight * LIST_SHARE) : 0
  const marked = fit <= windowHeight * FIT_SHARE ? fit : 0
  return Math.round(Math.max(windowHeight * HALF_SHARE, list, marked))
}

/** Reports how much of the content has to show so that what is marked with data-fit is whole. */
export function followFit(content: HTMLElement, report: (height: number) => void) {
  const target = content.querySelector('[data-fit]')
  if (!target) return
  const observer = new ResizeObserver(() => {
    const above = target.getBoundingClientRect().bottom - content.getBoundingClientRect().top
    report(Math.round(above + content.scrollTop + FIT_REST))
  })
  observer.observe(target)
  return () => observer.disconnect()
}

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
