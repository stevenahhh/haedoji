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
