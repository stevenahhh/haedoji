<script lang="ts">
  import type { Snippet } from 'svelte'
  import { app } from '../app.svelte'

  let {
    narrow,
    height = $bindable(),
    children,
  }: { narrow: boolean; height: number; children: Snippet } = $props()

  const STOPS = ['peek', 'half', 'full'] as const
  const NAMES = { peek: '작게', half: '절반', full: '전체' }
  let stop = $state<(typeof STOPS)[number]>('peek')
  let windowHeight = $state(innerHeight)
  let body = $state<HTMLElement>()
  let drag = $state<{ from: number; height: number; moved: number } | null>(null)

  const stops = $derived({ peek: 84, half: windowHeight * 0.52, full: windowHeight - 72 })
  const visible = $derived(
    Math.min(stops.full, Math.max(stops.peek, stops[stop] - (drag?.moved ?? 0))),
  )

  $effect(() => {
    height = stops[stop]
  })

  $effect(() => {
    void app.current?.place
    if (app.view !== 'browse' && stop === 'peek') stop = 'half'
    if (body) body.scrollTop = 0
  })

  const cycle = () => (stop = STOPS[(STOPS.indexOf(stop) + 1) % STOPS.length])

  function start(event: PointerEvent) {
    drag = { from: event.clientY, height: stops[stop], moved: 0 }
    ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  }

  function move(event: PointerEvent) {
    if (drag) drag.moved = event.clientY - drag.from
  }

  function end() {
    if (!drag) return
    const { moved } = drag
    const reached = visible
    drag = null
    if (Math.abs(moved) < 6) return cycle()
    const nearest = (a: keyof typeof stops, b: keyof typeof stops) =>
      Math.abs(stops[a] - reached) < Math.abs(stops[b] - reached) ? a : b
    stop = STOPS.reduce(nearest)
  }
</script>

<svelte:window bind:innerHeight={windowHeight} />

<section
  class={['panel glass', drag && 'panel--dragging']}
  aria-label="해돋이 정보"
  style:--hidden={narrow ? `${stops.full - visible}px` : '0px'}
  style:height={narrow ? `${stops.full}px` : null}
  onfocusin={(event) => {
    const field = (event.target as HTMLElement).matches('input[type="search"]')
    if (narrow && field) stop = 'full'
  }}
>
  {#if narrow}
    <button
      class="grabber"
      aria-label="정보 창 크기 바꾸기, 지금 {NAMES[stop]}"
      onpointerdown={start}
      onpointermove={move}
      onpointerup={end}
      onpointercancel={() => (drag = null)}
      onkeydown={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return
        event.preventDefault()
        cycle()
      }}
    ></button>
  {/if}
  <div class="panel__body" bind:this={body}>
    {@render children()}
  </div>
</section>

<style>
  .panel {
    position: absolute;
    top: var(--inset);
    bottom: var(--inset);
    left: var(--inset);
    width: 380px;
    display: grid;
    grid-template-rows: minmax(0, 1fr);
    border-radius: var(--radius-panel);
    overflow: hidden;
  }

  .panel__body {
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 16px 16px calc(16px + var(--hidden) + env(safe-area-inset-bottom));
    scrollbar-width: thin;
    scrollbar-color: var(--edge) transparent;
  }

  @media (max-width: 767px) {
    .panel {
      top: auto;
      bottom: 0;
      left: 0;
      width: 100%;
      grid-template-rows: auto minmax(0, 1fr);
      border-radius: var(--radius-panel) var(--radius-panel) 0 0;
      border-width: 1px 0 0;
      transform: translateY(var(--hidden));
      transition: transform var(--sheet);
    }

    .panel--dragging {
      transition: none;
    }

    .panel__body {
      padding-top: 0;
    }

    .grabber {
      height: 28px;
      touch-action: none;
      cursor: grab;
    }

    .grabber::before {
      content: '';
      display: block;
      width: 36px;
      height: 5px;
      margin: 0 auto;
      border-radius: 3px;
      background: var(--edge);
    }

    .grabber:focus-visible {
      outline-offset: -4px;
      border-radius: 14px;
    }
  }
</style>
