export type Stop = 'peek' | 'half' | 'full'

export const STOPS = ['peek', 'half', 'full'] as const
const TAP_PX = 6
const FLICK_PX_PER_MS = 0.5

const HALF_SHARE = 0.56
/** A very short phone gives the map more room, so that the answer and the map buttons stand apart. */
const SHORT_PX = 600
const SHORT_SHARE = 0.5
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
  return Math.round(Math.max(windowHeight * (windowHeight < SHORT_PX ? SHORT_SHARE : HALF_SHARE), list, marked))
}

/** The small size ends just below the part of the head that is marked as its core. */
export function peekHeight(head: HTMLElement, sheet: HTMLElement): number | null {
  const core = head.querySelector('[data-peek]')
  if (!core) return null
  const bottom = core.getBoundingClientRect().bottom - head.getBoundingClientRect().top
  return Math.round(bottom + 22 + parseFloat(getComputedStyle(sheet).paddingBottom))
}

export const stopBeside = (stop: Stop, direction: -1 | 1) =>
  STOPS[Math.min(STOPS.length - 1, Math.max(0, STOPS.indexOf(stop) + direction))]

export const nearestStop = (stops: Record<Stop, number>, height: number) =>
  STOPS.reduce((a, b) => (Math.abs(stops[a] - height) <= Math.abs(stops[b] - height) ? a : b))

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

/** After a reload the content arrives bit by bit; the reader returns to the place once it is there. */
export function scrollWhenTall(scroller: HTMLElement, top: number) {
  if (!top) return
  const stop = new AbortController()
  const observer = new ResizeObserver(() => {
    scroller.scrollTop = top
    if (Math.abs(scroller.scrollTop - top) < 1) stop.abort()
  })
  stop.signal.addEventListener('abort', () => observer.disconnect())
  for (const child of scroller.children) observer.observe(child)
  for (const type of ['wheel', 'pointerdown', 'keydown']) {
    scroller.addEventListener(type, () => stop.abort(), { signal: stop.signal, passive: true })
  }
}

export const SLIDE = { duration: 320, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' }

/** How much of the sheet is on the screen at this moment. */
export const visibleHeight = (sheet: HTMLElement) => innerHeight - sheet.getBoundingClientRect().top

/** Moves the sheet between two sizes by its position alone, so its content is laid out only once. */
export class SheetSlide {
  /** Height of the box on the way, or null at rest. */
  box = $state<number | null>(null)
  #motion: Animation | null = null

  run(sheet: HTMLElement, from: number, to: number) {
    const box = Math.max(from, to)
    const at = (height: number) => ({ transform: `translateY(${box - height}px)` })
    this.#motion?.cancel()
    const motion = sheet.animate([at(from), at(to)], SLIDE)
    const end = () => {
      if (this.#motion === motion) this.box = null
    }
    motion.onfinish = end
    motion.oncancel = end
    this.#motion = motion
    this.box = box
  }
}

/** Moves the panel of a wide window out of view and back, from wherever it is at that moment. */
export class FoldSlide {
  isGone = $state(false)
  #motion: Animation | null = null

  constructor(isGone: boolean) {
    this.isGone = isGone
  }

  run(panel: HTMLElement, isAway: boolean, isReduced: boolean) {
    const [here, away] = isReduced
      ? [{ opacity: 1 }, { opacity: 0 }]
      : [{ transform: 'none' }, { transform: 'translateX(calc(-100% - 2 * var(--inset)))' }]
    const [from, to] = isAway ? [here, away] : [away, here]
    const { transform, opacity } = getComputedStyle(panel)
    const start = this.#motion?.playState === 'running' ? { transform, opacity: Number(opacity) } : from
    this.#motion?.cancel()
    this.#motion = panel.animate([start, to], SLIDE)
    this.#motion.onfinish = () => (this.isGone = isAway)
  }
}

/** Null keeps the size that was chosen before. */
type Direction = -1 | 0 | 1 | null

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
  readonly #settle: (height: number, direction: Direction) => void

  constructor(
    element: () => HTMLElement | undefined,
    settle: (height: number, direction: Direction) => void,
  ) {
    this.#element = element
    this.#settle = settle
  }

  /** A sheet that is still moving stops under the finger. */
  begin({ target, clientY, timeStamp }: PointerEvent, sheet: HTMLElement) {
    if ((target as HTMLElement).closest('input, select')) return
    const height = visibleHeight(sheet)
    const moving = sheet.getAnimations()
    if (moving.length) this.height = height
    for (const motion of moving) motion.cancel()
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
    } else if (this.height !== null) this.#settle(this.height, null)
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
