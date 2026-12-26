<script lang="ts">
  import PanelLeftClose from '@lucide/svelte/icons/panel-left-close'
  import { tick, untrack, type Snippet } from 'svelte'
  import { prefersReducedMotion } from 'svelte/motion'
  import { fade } from 'svelte/transition'
  import { app } from '../app.svelte'
  import Grabber from './Grabber.svelte'
  import {
    FoldSlide,
    followFit,
    middleHeight,
    nearestStop,
    peekHeight,
    scrollWhenTall,
    SheetDrag,
    SheetSlide,
    stopBeside,
    STOPS,
    visibleHeight,
    type Stop,
  } from './sheet.svelte'
  import Unfold from './Unfold.svelte'

  let {
    narrow,
    top,
    stop = $bindable(),
    height = $bindable(),
    folded = $bindable(),
    view,
    head,
    children,
  }: {
    narrow: boolean
    /** Height of the bar above the sheet, which the full sheet leaves free. */
    top: number
    stop: Stop
    height: number
    folded: boolean
    view: string
    head: Snippet
    children: Snippet
  } = $props()

  const HEAD_SHARE = 0.6

  let windowHeight = $state(innerHeight)
  let headHeight = $state(0)
  let peek = $state(120)
  let fitHeight = $state(0)
  let panel = $state<HTMLElement>()
  let headElement = $state<HTMLElement>()
  let body = $state<HTMLElement>()
  const drag = new SheetDrag(() => headElement, settle)
  const slide = new SheetSlide()
  let slideFrom = 0
  let releases = $state(0)
  const foldSlide = new FoldSlide(untrack(() => folded))

  const stops = $derived({
    peek,
    half: Math.max(middleHeight(windowHeight, headHeight, view, fitHeight), peek),
    full: windowHeight - top,
  })
  const shown = $derived(
    drag.height === null ? stops[stop] : Math.min(stops.full, Math.max(stops.peek, drag.height)),
  )
  const loose = $derived(headHeight > HEAD_SHARE * (narrow ? stops[stop] : windowHeight) && !(narrow && stop === 'peek'))

  $effect(() => {
    height = narrow ? stops[stop] : 0
  })

  $effect(() => {
    void releases
    const from = slideFrom
    const to = stops[stop]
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

  /** The small sheet ends just below the part marked as its core, so the next part looks cut. */
  $effect(() => {
    void [view, headHeight, windowHeight]
    if (headElement && panel) peek = peekHeight(headElement, panel) ?? peek
  })

  $effect(() => {
    void view
    fitHeight = 0
    if (body) return followFit(body, (above) => (fitHeight = untrack(() => headHeight) + above))
  })

  /** Where the head scrolls along, the same place in the list lies further down. */
  const above = () => (loose ? headHeight : 0)
  $effect(() => {
    void loose
    if (app.readTo > 0 && app.scroller) app.scroller.scrollTop = app.readTo + untrack(above)
  })

  $effect(() => {
    const { scroll, row, first } = app.arrival
    if (!first && untrack(() => stop === 'peek' && (app.current || app.listing.tab !== 'spots'))) stop = 'half'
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

  function settle(height: number, direction: -1 | 0 | 1 | null) {
    slideFrom = height
    releases++
    if (direction === null) return
    stop = direction ? stopBeside(stop, direction) : nearestStop(stops, height)
  }

  function raise({ target }: FocusEvent) {
    const element = target as HTMLElement
    if (!narrow) return
    if (element.matches('input[type="search"]')) stop = 'full'
    else if (stop === 'peek' && (body?.contains(element) || element.closest('[data-below-peek]'))) {
      stop = 'half'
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

<!-- A quick pointer leaves the head before the drag is known, so the window follows it. -->
<svelte:window
  bind:innerHeight={windowHeight}
  onpointermove={(event) => drag.move(event)}
  onpointerup={(event) => drag.end(event)}
  onpointercancel={() => drag.cancel()}
/>

{#if folded && !narrow}<Unfold onclick={() => fold(false)} />{/if}

<section
  bind:this={panel}
  class={['panel', loose && 'panel--loose']}
  aria-label="해돋이 정보"
  hidden={foldSlide.isGone && !narrow}
  inert={folded && !narrow}
  style:height={narrow ? `${drag.height === null ? (slide.box ?? stops[stop]) : stops.full}px` : null}
  style:transform={narrow && drag.height !== null ? `translateY(${stops.full - shown}px)` : null}
  onfocusin={raise}
  onscrollcapture={({ target }) => target === app.scroller && (app.readTo = app.scroller!.scrollTop - above())}
>
  <div
    role="presentation"
    class="panel__head"
    bind:this={headElement}
    bind:clientHeight={headHeight}
    onpointerdown={(event) => narrow && panel && drag.begin(event, panel)}
  >
    {#if narrow}
      <Grabber {stop} onclick={() => (stop = STOPS[(STOPS.indexOf(stop) + 1) % STOPS.length])} />
    {:else}
      <button
        class="icon-button fold"
        aria-label="정보 창 접기"
        title="정보 창 접기"
        onclick={() => fold(true)}
      >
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
    border: 1px solid var(--separator);
    border-radius: var(--radius-panel);
    background: var(--panel);
    -webkit-backdrop-filter: var(--blur-panel);
    backdrop-filter: var(--blur-panel);
    box-shadow: var(--shadow);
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
      padding-top: 0;
      touch-action: none;
    }

    /* A head that scrolls with the list is swiped like it; only the handle still drags. */
    .panel--loose .panel__head {
      touch-action: pan-y;
    }
  }
</style>
