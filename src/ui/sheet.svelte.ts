/** Room below the last part that the small sheet shows. */
const REST_PX = 18

/** Reports how tall the sheet has to be so that everything marked with data-peek is whole. */
export function followPeek(panel: HTMLElement, report: (height: number) => void) {
  const parts = [...panel.querySelectorAll<HTMLElement>('[data-peek]')]
  const last = parts.at(-1)
  if (!last) return
  const observer = new ResizeObserver(() => {
    const scrolled = panel.scrollTop + (last.closest('.panel__body')?.scrollTop ?? 0)
    const bottom = last.getBoundingClientRect().bottom - panel.getBoundingClientRect().top + scrolled
    report(Math.round(bottom + REST_PX + parseFloat(getComputedStyle(panel).paddingBottom)))
  })
  for (const part of parts) observer.observe(part)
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
