import { tick } from 'svelte'

const FOCUSABLE = 'button, a[href], input, select, summary, [tabindex]'

/**
 * A pressed button often goes away with the thing it changed. The focus then moves to the
 * nearest control that is left, or to the title of the view, instead of the start of the page.
 */
export function keepFocus(root: HTMLElement): () => void {
  let last: Element | null = null
  let parents: Element[] = []

  const remember = ({ target }: FocusEvent) => {
    last = target as Element
    parents = []
    for (let parent = last.parentElement; parent && parent !== root; parent = parent.parentElement) {
      parents.push(parent)
    }
  }
  const observer = new MutationObserver(() => {
    if (!last || last.isConnected || document.activeElement !== document.body) return
    const home = parents.find((parent) => parent.isConnected)
    const near = [...(home?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])]
    const next = near.find((element) => element.tabIndex >= 0 && !element.closest('[inert], [hidden]'))
    last = null
    ;(next ?? root.querySelector<HTMLElement>('[data-view-title]'))?.focus()
  })

  root.addEventListener('focusin', remember)
  observer.observe(root, { childList: true, subtree: true })
  return () => {
    root.removeEventListener('focusin', remember)
    observer.disconnect()
  }
}

/** Tells later whether someone has gone on to another control since now. */
export function watchFocus() {
  const from = document.activeElement
  let hasMoved = false
  const notice = ({ target }: FocusEvent) => {
    if (from?.isConnected && target !== from) hasMoved = true
  }
  document.addEventListener('focusin', notice)
  return () => {
    document.removeEventListener('focusin', notice)
    return hasMoved
  }
}

/** A result takes the focus only from someone who still waits for it. */
export async function focusAfter(task: Promise<unknown>, target: () => HTMLElement | null | undefined) {
  const hasMoved = watchFocus()
  await task
  await tick()
  if (!hasMoved()) target()?.focus()
}

/** After a row has gone, the focus stays at its place in the list, or goes to the title of an empty one. */
export async function focusRowNear(list: HTMLElement | undefined, selector: string, at: number) {
  await tick()
  const left = list?.querySelectorAll<HTMLElement>(selector)
  const next = left?.[Math.min(at, left.length - 1)]
  ;(next ?? document.querySelector<HTMLElement>('[data-view-title]'))?.focus()
}
