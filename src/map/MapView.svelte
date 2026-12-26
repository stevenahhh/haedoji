<script lang="ts">
  import {
    setWorkerUrl,
    type Map as MapLibre,
    type PaddingOptions,
  } from 'maplibre-gl'
  import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
  import 'maplibre-gl/dist/maplibre-gl.css'
  import './credits.css'
  import { onMount, tick, untrack } from 'svelte'
  import { prefersReducedMotion } from 'svelte/motion'
  import { MediaQuery } from 'svelte/reactivity'
  import { app } from '../app.svelte'
  import { causeOf } from '../estimate.svelte'
  import { finder } from '../finder.svelte'
  import { samePlace, type Place } from '../places'
  import Callout from './Callout.svelte'
  import { centerOf, clearOf, fit, MAX_ZOOM, smallestZoom } from './camera'
  import { readColors } from './colors'
  import { addCredits, closeCredits } from './credits'
  import { createMap } from './create'
  import { addMarker } from './drag'
  import { markFeatures, pathFeatures, setData, spotFeatures, whereIs } from './features'
  import { addGlyphs } from './glyphs'
  import { ClearSpace } from './space'
  import { inkSpots } from './spotLayers'
  import MapControls from './MapControls.svelte'
  import MapHints from './MapHints.svelte'
  import MapStatus from './MapStatus.svelte'
  import { TileWatch } from './tiles'
  import { MapPointer } from './pointer.svelte'
  import { loadStyle } from './style'
  import { forgetView, recallView, storeView, type KeptView } from './view'
  import { nameChosen, viewOf } from './subject'

  setWorkerUrl(workerUrl)

  let { padding, covered, fold }: { padding: PaddingOptions; covered: boolean; fold: boolean } = $props()

  const PROBE_REM = 10
  const STEP = 0.01
  const dark = new MediaQuery('(prefers-color-scheme: dark)')
  const contrast = new MediaQuery('(prefers-contrast: more)')

  let container: HTMLElement
  let callout = $state<HTMLElement>()
  let calloutHeight = $state(0)
  let calloutWidth = $state(0)
  let map = $state.raw<MapLibre | null>(null)
  let pointer = $state.raw<MapPointer | null>(null)
  let isStyled = $state(false)
  let isRetrying = $state(false)
  let attempt = $state(0)
  const tiles = new TileWatch(() => void attempt++)
  let zoom = $state(6)
  let controlsHeight = $state(0)
  let probeWidth = $state(PROBE_REM * 16)
  let spoken = $state('')
  let hasFocus = $state(false)
  /** A map that was moved by hand stays where it is until something new is shown. */
  let wasMoved = false
  /** The address of a reloaded page, whose view of the map stays until something else is shown. */
  let returnedTo: string | null = null
  /** That view, until the map is moved: a large sheet leaves it no room, so it is taken up again. */
  let returned: KeptView | null = null
  let space: ClearSpace | null = null
  /** A press on a control moved the map, which only the voice can tell to those who do not see it. */
  let wasAsked = false

  const textScale = $derived(probeWidth / (PROBE_REM * 16))
  /** The callout grows with the text; 16 px of it lie at and below the point. */
  const calloutTop = $derived(Math.max(88, calloutHeight - 16))
  const calloutSide = $derived(Math.max(122 * textScale, calloutWidth / 2 + 8))
  const current = $derived(app.current)
  const place = $derived(current?.place)
  const point = $derived(place && `${place.lat},${place.lon}`)
  const path = $derived(pathFeatures(current))
  const isCompare = $derived(!current && app.listing.tab === 'compare')
  /** Places that a search or the look around has found, which are not among the spots shown. */
  const others = $derived<Place[]>(
    current ? (current.nearby?.found.map((found) => found.place) ?? []) : (finder.found ?? []),
  )
  const marks = $derived(markFeatures(app.saved.places.filter((one) => !place || !samePlace(one, place)), isCompare ? app.compared : [], others))
  const marked = $derived(
    [current?.place, ...app.saved.places, ...(isCompare ? app.comparison.places : []), ...others].flatMap(
      (one) => one?.name ?? [],
    ),
  )
  const duration = () => (prefersReducedMotion.current ? 0 : 700)

  onMount(() => {
    const kept = recallView()
    const created = createMap(container, kept, {
      onfocus: (isVisible) => (hasFocus = isVisible),
      onenter: (target) => app.chooseOnMap(centerOf(target)),
    })
    if (!created) {
      app.mapFailure = 'graphics'
      return
    }
    wasMoved = kept !== null
    if (kept) returnedTo = location.hash
    returned = kept
    space = new ClearSpace(created, () => textScale)
    created.on('style.load', () => {
      space?.reset()
      isStyled = true
      void addGlyphs(created, readColors())
      draw()
    })
    created.on('error', () => {
      if (isStyled) tiles.miss()
    })
    created.on('zoom', () => (zoom = created.getZoom()))
    created.on('movestart', ({ originalEvent }) => {
      tiles.move()
      if (!originalEvent) return
      wasMoved = true
      returned = null
    })
    created.on('resize', () => {
      if (!wasMoved) aim()
    })
    created.on('moveend', () => {
      if (!wasMoved) forgetView()
      else if (!covered) storeView(created)
      nameChosen(created)
      if (hasFocus || wasAsked) spoken = `지도 중앙은 ${whereIs(created, centerOf(created))}입니다`
      wasAsked = false
    })
    created.on('idle', () => nameChosen(created))
    pointer = new MapPointer(created, (center, to) => zoomTo(to, center))
    map = created
    return () => created.remove()
  })

  function zoomTo(to: number, center?: [number, number]) {
    wasMoved = true
    wasAsked = true
    returned = null
    map?.easeTo({ zoom: to, ...(center && { center }), duration: duration() })
  }

  $effect(() => {
    void attempt
    void contrast.current
    const target = map
    const scale = textScale
    if (!target) return
    let stale = false
    isRetrying = untrack(() => !app.hasMap)
    tiles.reset()
    loadStyle(dark.current, readColors(), scale).then(
      (style) => {
        if (stale) return
        const isWaiting = document.activeElement?.closest('[data-map-status]')
        app.mapFailure = null
        if (isWaiting) void tick().then(() => target.getCanvas().focus())
        isRetrying = false
        target.setStyle(style, { diff: false })
      },
      (error) => {
        if (stale) return
        app.mapFailure = causeOf(error)
        isRetrying = false
      },
    )
    return () => {
      stale = true
    }
  })

  function draw() {
    if (!map?.getLayer('spots')) return
    for (const source of ['spots', 'spot-dots']) setData(map, source, spotFeatures(app.mapSpots))
    setData(map, 'path', path)
    setData(map, 'marks', marks)
    inkSpots(map, readColors(), current !== null)
    space?.update(marked)
  }

  $effect(() => {
    void [path, marks, app.mapSpots, current]
    draw()
  })

  function aim() {
    if (!map) return
    returned = null
    const { points, room, maxZoom, hasCallout = false } = viewOf({ current, others, isCompare, textScale, calloutTop, calloutSide })
    const rooms = clearOf(controlsHeight, room, padding)
    fit(map, points, { padding, rooms, maxZoom, hasCallout, duration: duration() })
  }

  $effect(() => {
    void [map, point, current?.terrain, isCompare && app.comparison.places, app.mapSpots]
    void [others, current?.nearby?.done]
    untrack(() => {
      if (wasMoved && returnedTo === location.hash && !others.length) return
      if (wasMoved && !current && !isCompare && !app.isFiltered && !others.length) return
      wasMoved = false
      aim()
    })
  })

  $effect(() => {
    void [padding.top, padding.right, padding.bottom, padding.left, textScale, calloutTop, calloutSide]
    untrack(() => {
      if (wasMoved) map?.easeTo({ ...returned, padding, duration: duration() })
      else aim()
    })
  })

  $effect(() => {
    if (!map || !callout || !point) return
    return addMarker(map, {
      element: callout,
      at: untrack(() => app.current!.place),
      ondrop: ({ lat, lng }) => {
        const before = app.current
        app.chooseOnMap({ lat, lon: lng })
        return app.current !== before
      },
    })
  })

  $effect(() => (map ? addCredits(map, fold) : undefined))

  $effect(() => void (map && app.notices.current && closeCredits(map)))
</script>

<div class="probe" style:width="{PROBE_REM}rem" bind:offsetWidth={probeWidth} aria-hidden="true"></div>

<MapControls
  bind:bottom={controlsHeight}
  {covered}
  limit={innerHeight - padding.bottom!}
  canZoomIn={zoom < MAX_ZOOM - STEP}
  canZoomOut={!map || zoom > smallestZoom(map) + STEP}
  onzoom={(by) => zoomTo(zoom + by)}
  oncenter={() => map && app.chooseOnMap(centerOf(map))}
/>
<MapStatus
  {padding}
  loading={!isStyled}
  failure={app.mapFailure}
  {isRetrying}
  onretry={() => attempt++}
/>

<div class="map" inert={covered || !app.hasMap} bind:this={container}></div>
<p class="visually-hidden" aria-live="polite">{spoken}</p>

<MapHints {pointer} {padding} {hasFocus} showCenter={isStyled && app.hasMap} />

<div hidden>
  {#if current && app.hasMap}
    {#key point}<Callout estimate={current} bind:element={callout} bind:height={calloutHeight} bind:width={calloutWidth} />{/key}
  {/if}
</div>

<style>
  .probe {
    position: absolute;
    height: 0;
    visibility: hidden;
  }

  .map {
    position: absolute;
    z-index: 0;
    inset: 0;
    isolation: isolate;
    background: var(--map-ground);
  }

  .map :global(.maplibregl-canvas:focus-visible) {
    outline-offset: -4px;
  }
</style>
