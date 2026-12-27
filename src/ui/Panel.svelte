<script lang="ts">
  import ChevronDown from '@lucide/svelte/icons/chevron-down'
  import ChevronUp from '@lucide/svelte/icons/chevron-up'
  import PanelLeftClose from '@lucide/svelte/icons/panel-left-close'
  import { tick, untrack, type Snippet } from 'svelte'
  import { prefersReducedMotion } from 'svelte/motion'
  import { fade } from 'svelte/transition'
  import { app } from '../app.svelte'
  import { FoldSlide, followPeek, scrollWhenTall, SheetSlide, visibleHeight } from './sheet.svelte'
  import Unfold from './Unfold.svelte'

  let {
    narrow,
    top,
    expanded = $bindable(),
    height = $bindable(),
    small = $bindable(),
    folded = $bindable(),
    view,
    head,
    children,
  }: {
    narrow: boolean
    /** Height of what stands above the sheet, which the large sheet leaves free. */
    top: number
    expanded: boolean
    height: number
    /** Height of the small sheet, which the map keeps in mind while the large one covers it. */
    small: number
    folded: boolean
    view: string
    head: Snippet
    children: Snippet
  } = $props()

  const HEAD_SHARE = 0.6
  /** Very large text may not leave the map without any room. */
  const SMALL_SHARE = 0.7
  const BUTTON_GAP = 8

  let windowHeight = $state(innerHeight)
  let headHeight = $state(0)
  let peek = $state(120)
  let panel = $state<HTMLElement>()
  let body = $state<HTMLElement>()
  const slide = new SheetSlide()
  let slideFrom = 0
  const foldSlide = new FoldSlide(untrack(() => folded))

  const target = $derived(expanded ? windowHeight - top : Math.min(peek, windowHeight * SMALL_SHARE))
  const loose = $derived(headHeight > HEAD_SHARE * (narrow ? windowHeight - top : windowHeight) && (!narrow || expanded))

  $effect(() => {
    height = narrow ? target : 0
    if (!expanded) small = target
  })

  $effect(() => {
    const from = slideFrom
    const to = target
    slideFrom = to
    if (!narrow || !panel || !from || from === to) return
    if (prefersReducedMotion.current) panel.animate({ opacity: [0.2, 1] }, 200)
    else slide.run(panel, from, to)
    return () => {
      if (panel && slide.box !== null) slideFrom = visibleHeight(panel)
    }
  })

  $effect(() => {
    app.scroller = (loose ? panel : body) ?? null
    app.headAbove = above()
  })

  $effect(() => {
    void [view, body]
    if (panel) return followPeek(panel, (height) => (peek = height))
  })

  /** Where the head scrolls along, the same place in the list lies further down. */
  const above = () => (loose ? headHeight : 0)
  $effect(() => {
    void loose
    if (app.readTo > 0 && app.scroller) app.scroller.scrollTop = app.readTo + untrack(above)
  })

  $effect(() => {
    const { scroll, row, first } = app.arrival
    /** A place shows its answer below the map; the list comes back the way it was left. */
    if (!first) expanded = untrack(() => !app.current) && (scroll > 0 || row !== null)
    app.readTo = 0
    void tick().then(() => {
      const { scroller } = app
      if (!scroller) return
      app.readTo = scroll
      scroller.scrollTop = scroll + above()
      if (first) return scrollWhenTall(scroller, scroll + above())
      const opened = row && scroller.querySelector<HTMLElement>(`[data-row="${CSS.escape(row)}"]`)
      const target = opened || panel?.querySelector<HTMLElement>('[data-view-title]')
      target?.focus({ preventScroll: true })
      if (!opened) return
      opened.dataset.opened = ''
      opened.addEventListener('blur', () => delete opened.dataset.opened, { once: true })
    })
  })

  function toggle() {
    expanded = !expanded
    if (!expanded) app.scroller?.scrollTo(0, 0)
  }

  function raise({ target }: FocusEvent) {
    const element = target as HTMLElement
    if (!narrow || expanded) return
    if (element.matches('input[type="search"]') || (body?.contains(element) && !element.closest('[data-peek]'))) {
      expanded = true
    }
  }

  async function fold(next: boolean) {
    folded = next
    if (!next) foldSlide.isGone = false
    await tick()
    document.querySelector<HTMLElement>(next ? '.unfold' : '.fold')?.focus()
    if (panel) foldSlide.run(panel, next, prefersReducedMotion.current)
  }
</script>

<svelte:window bind:innerHeight={windowHeight} />

{#if folded && !narrow}<Unfold onclick={() => fold(false)} />{/if}
{#if narrow}
  <button class="more glass" data-cover aria-expanded={expanded} style:bottom="{target + BUTTON_GAP}px" onclick={toggle}>
    {#if expanded}<ChevronDown size="1.2em" />접기{:else}<ChevronUp size="1.2em" />더 보기{/if}
  </button>
{/if}

<section
  bind:this={panel}
  class={['panel glass', loose && 'panel--loose', !expanded && 'panel--small']}
  aria-label="해돋이 정보"
  hidden={foldSlide.isGone && !narrow}
  inert={folded && !narrow}
  style:height={narrow ? `${slide.box ?? target}px` : null}
  onfocusin={raise}
  onscrollcapture={({ target }) => target === app.scroller && (app.readTo = app.scroller!.scrollTop - above())}
>
  <div role="presentation" class="panel__head" bind:clientHeight={headHeight}>
    {#if !narrow}
      <button class="icon-button fold" aria-label="정보 창 접기" title="정보 창 접기" onclick={() => fold(true)}>
        <PanelLeftClose size="1.2em" />
      </button>
    {/if}
    {@render head()}
  </div>
  {#key view}
    <div class="panel__body" bind:this={body} in:fade={{ duration: 200 }}>
      {@render children()}
    </div>
  {/key}
</section>

<style>
  .panel {
    position: absolute;
    z-index: 2;
    top: var(--inset);
    bottom: var(--inset);
    left: calc(var(--inset) + env(safe-area-inset-left));
    width: var(--panel-width);
    display: grid;
    grid-template: auto minmax(0, 1fr) / minmax(0, 1fr);
    border-radius: var(--radius-panel);
    --ground: var(--panel);
    --blur: var(--blur-panel);
    overflow: hidden;
  }

  .panel[hidden] {
    display: none;
  }

  .panel__head {
    position: relative;
    padding: 12px 16px 8px;
  }

  .panel__body {
    container-type: inline-size;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    overflow-anchor: none;
    padding: 4px 16px 24px;
    scroll-padding: 12px 0 32px;
    scrollbar-width: thin;
    scrollbar-color: var(--edge) transparent;
    mask-image: linear-gradient(to top, transparent, #000000 24px);
  }

  .panel--loose {
    overflow-y: auto;
    grid-template: auto auto / minmax(0, 1fr);
  }

  .panel--loose .panel__body {
    overflow: visible;
    mask-image: none;
  }

  .more {
    position: absolute;
    z-index: 2;
    right: 0;
    left: 0;
    width: fit-content;
    margin-inline: auto;
    display: flex;
    align-items: center;
    gap: 4px;
    min-height: 44px;
    padding: 0 18px 0 14px;
    border-radius: var(--radius-control);
    font-weight: 600;
    white-space: nowrap;
    transition: bottom 320ms cubic-bezier(0.2, 0.8, 0.2, 1);
  }

  .more:hover {
    --ground: color-mix(in srgb, var(--glass-solid) 88%, var(--text));
  }

  @media (prefers-reduced-motion: reduce) {
    .more {
      transition: none;
    }
  }

  .fold {
    position: absolute;
    z-index: 1;
    top: 8px;
    right: 8px;
    color: var(--text-2);
  }

  @media (max-width: 767px) {
    .panel {
      top: auto;
      bottom: 0;
      left: 0;
      width: 100%;
      padding-bottom: env(safe-area-inset-bottom);
      border-width: 1px 0 0;
      border-radius: var(--radius-panel) var(--radius-panel) 0 0;
    }

    .panel__head {
      padding-top: 16px;
    }

    /* The small sheet shows the answer whole; the rest waits behind the button above it. */
    .panel--small .panel__body {
      overflow: hidden;
      mask-image: none;
    }
  }
</style>
