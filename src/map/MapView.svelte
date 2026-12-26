<script lang="ts">
  import {
    AttributionControl,
    Marker,
    setWorkerUrl,
    type Map as MapLibre,
    type PaddingOptions,
  } from 'maplibre-gl'
  import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
  import 'maplibre-gl/dist/maplibre-gl.css'
  import './credits.css'
  import { onMount, untrack } from 'svelte'
  import { prefersReducedMotion } from 'svelte/motion'
  import { MediaQuery } from 'svelte/reactivity'
  import { app } from '../app.svelte'
  import { causeOf, type Cause } from '../estimate.svelte'
  import { finder } from '../finder.svelte'
  import type { Place } from '../places'
  import Callout from './Callout.svelte'
  import { centerOf, clearOf, fit, MAX_ZOOM, smallestZoom } from './camera'
  import { readColors } from './colors'
  import { createMap } from './create'
  import { markFeatures, nameNear, pathFeatures, setData, spotFeatures } from './features'
  import { addGlyphs } from './glyphs'
  import { inkSpots } from './spotLayers'
  import MapControls from './MapControls.svelte'
  import MapHints from './MapHints.svelte'
  import MapStatus from './MapStatus.svelte'
  import { MapPointer } from './pointer.svelte'
  import { loadStyle } from './style'
  import { recallView, storeView } from './view'
  import { viewOf } from './subject'

  setWorkerUrl(workerUrl)

  let { padding, covered, fold }: { padding: PaddingOptions; covered: boolean; fold: boolean } = $props()

  const TILE_ERRORS = 4
  const PROBE_REM = 10
  const STEP = 0.01
  /** How far a spoken name may lie from the center of a map that shows whole provinces. */
  const SPOKEN_M = 60_000
  const dark = new MediaQuery('(prefers-color-scheme: dark)')
  const contrast = new MediaQuery('(prefers-contrast: more)')

  let container: HTMLElement
  let callout = $state<HTMLElement>()
  let map = $state.raw<MapLibre | null>(null)
  let pointer = $state.raw<MapPointer | null>(null)
  let isStyled = $state(false)
  let failure = $state<Cause | null>(null)
  let tileErrors = $state(0)
  let isRetrying = $state(false)
  let attempt = $state(0)
  let zoom = $state(6)
  let controlsHeight = $state(0)
  let probeWidth = $state(PROBE_REM * 16)
  let spoken = $state('')
  let hasFocus = $state(false)
  /** A map that was moved by hand stays where it is until something new is shown. */
  let wasMoved = false
  /** A press on a control moved the map, which only the voice can tell to those who do not see it. */
  let wasAsked = false

  const textScale = $derived(probeWidth / (PROBE_REM * 16))
  const current = $derived(app.current)
  const place = $derived(current?.place)
  const point = $derived(place && `${place.lat},${place.lon}`)
  const path = $derived(pathFeatures(current))
  const isCompare = $derived(!current && app.listing.tab === 'compare')
  /** Places that a search or the look around has found, which are not among the spots shown. */
  const others = $derived<Place[]>(
    current ? (current.nearby?.found.map((found) => found.place) ?? []) : (finder.found ?? []),
  )
  const marks = $derived(markFeatures(app.saved.places, isCompare ? app.compared : [], others))
  const duration = () => (prefersReducedMotion.current ? 0 : 700)

  onMount(() => {
    const kept = app.current ? null : recallView()
    const created = createMap(container, kept)
    if (!created) {
      failure = 'graphics'
      return
    }
    wasMoved = kept !== null
    created.on('style.load', () => {
      isStyled = true
      void addGlyphs(created, readColors())
      draw()
    })
    created.on('error', () => {
      if (isStyled) tileErrors++
    })
    created.on('zoom', () => (zoom = created.getZoom()))
    created.on('movestart', ({ originalEvent }) => {
      if (originalEvent) wasMoved = true
    })
    created.on('resize', () => {
      if (!wasMoved) aim()
    })
    created.on('moveend', () => {
      if (!app.current) storeView(created)
      nameChosen(created, false)
      if (hasFocus || wasAsked) spoken = `지도 중앙은 ${nameNear(created, centerOf(created), SPOKEN_M) ?? '바다'}입니다`
      wasAsked = false
    })
    created.on('idle', () => nameChosen(created, true))
    const canvas = created.getCanvas()
    canvas.addEventListener('focus', () => (hasFocus = canvas.matches(':focus-visible')))
    canvas.addEventListener('blur', () => (hasFocus = false))
    canvas.addEventListener('keydown', ({ key }) => {
      if (key === 'Enter') app.chooseOnMap(centerOf(created))
    })
    pointer = new MapPointer(created, (center, to) => zoomTo(to, center))
    map = created
    return () => created.remove()
  })

  function zoomTo(to: number, center?: [number, number]) {
    wasMoved = true
    wasAsked = true
    map?.easeTo({ zoom: to, ...(center && { center }), duration: duration() })
  }

  /** Only a map that has loaded everything can tell that no name is near. */
  function nameChosen(target: MapLibre, isComplete: boolean) {
    if (!app.current || !app.needsName) return
    const { lat, lon } = app.current.place
    const name = nameNear(target, { lat, lon })
    if (name) app.nameChosen(name)
    else if (isComplete) app.nameChosen(`위도 ${lat.toFixed(2)}, 경도 ${lon.toFixed(2)}`)
  }

  $effect(() => {
    void attempt
    void contrast.current
    const target = map
    const isDark = dark.current
    const scale = textScale
    if (!target) return
    let stale = false
    isRetrying = untrack(() => failure !== null)
    tileErrors = 0
    loadStyle(isDark, readColors(), scale).then(
      (style) => {
        if (stale) return
        failure = null
        isRetrying = false
        target.setStyle(style, { diff: false })
      },
      (error) => {
        if (stale) return
        failure = causeOf(error)
        isRetrying = false
      },
    )
    return () => {
      stale = true
    }
  })

  function draw() {
    if (!map?.getLayer('spots')) return
    const spots = spotFeatures(app.mapSpots)
    setData(map, 'spots', spots)
    setData(map, 'spot-dots', spots)
    setData(map, 'path', path)
    setData(map, 'marks', marks)
    const marked = [current?.place, ...app.saved.places, ...(isCompare ? app.comparison.places : []), ...others]
    inkSpots(map, readColors(), current !== null, marked.flatMap((one) => one?.name ?? []))
  }

  $effect(() => {
    void [path, marks, app.mapSpots, current]
    draw()
  })

  function aim() {
    if (!map) return
    const { points, room, maxZoom } = viewOf({ current, others, isCompare, textScale })
    const rooms = clearOf(controlsHeight, room, padding)
    fit(map, points, { padding, rooms, maxZoom, duration: duration() })
  }

  $effect(() => {
    void [map, point, current?.terrain, isCompare && app.comparison.places, app.mapSpots]
    void [others, current?.nearby?.done]
    untrack(() => {
      if (wasMoved && !current && !isCompare && !app.isFiltered && !others.length) return
      wasMoved = false
      aim()
    })
  })

  $effect(() => {
    void [padding.top, padding.right, padding.bottom, padding.left, textScale]
    untrack(() => {
      if (wasMoved) map?.easeTo({ padding, duration: duration() })
      else aim()
    })
  })

  $effect(() => {
    const target = map
    if (!target || !callout || !point) return
    const { lat, lon } = untrack(() => app.current!.place)
    const marker = new Marker({ element: callout, anchor: 'bottom', offset: [0, 22], draggable: true })
      .setLngLat([lon, lat])
      .addTo(target)
    marker.on('dragend', () => {
      const dropped = marker.getLngLat()
      const before = app.current
      app.chooseOnMap({ lat: dropped.lat, lon: dropped.lng })
      if (app.current === before) marker.setLngLat([lon, lat])
    })
    return () => marker.remove()
  })

  $effect(() => {
    const credits = new AttributionControl({ compact: fold })
    map?.addControl(credits)
    if (fold) {
      const box = container.querySelector('.maplibregl-ctrl-attrib')
      box?.classList.remove('maplibregl-compact-show')
      box?.removeAttribute('open')
    }
    return () => map?.removeControl(credits)
  })
</script>

<div class="probe" style:width="{PROBE_REM}rem" bind:offsetWidth={probeWidth} aria-hidden="true"></div>

<MapControls
  bind:bottom={controlsHeight}
  {covered}
  canZoomIn={zoom < MAX_ZOOM - STEP}
  canZoomOut={!map || zoom > smallestZoom(map) + STEP}
  onzoom={(by) => zoomTo(zoom + by)}
  oncenter={() => map && app.chooseOnMap(centerOf(map))}
/>
<MapStatus
  {padding}
  loading={!isStyled}
  {failure}
  {isRetrying}
  tilesFailed={tileErrors >= TILE_ERRORS}
  onretry={() => attempt++}
/>

<div class="map" inert={covered} bind:this={container}></div>
<p class="visually-hidden" aria-live="polite">{spoken}</p>

<MapHints {pointer} {padding} {hasFocus} showCenter={!current && !isCompare && isStyled} />

<div hidden>
  {#if current}
    {#key point}<Callout estimate={current} bind:element={callout} />{/key}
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
