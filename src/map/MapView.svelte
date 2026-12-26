<script lang="ts">
  import Crosshair from '@lucide/svelte/icons/crosshair'
  import LocateFixed from '@lucide/svelte/icons/locate-fixed'
  import Minus from '@lucide/svelte/icons/minus'
  import Plus from '@lucide/svelte/icons/plus'
  import type { FeatureCollection } from 'geojson'
  import {
    AttributionControl,
    Map as MapLibre,
    Marker,
    setWorkerUrl,
    type GeoJSONSource,
    type PaddingOptions,
  } from 'maplibre-gl'
  import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
  import 'maplibre-gl/dist/maplibre-gl.css'
  import { onMount, untrack } from 'svelte'
  import { prefersReducedMotion } from 'svelte/motion'
  import { MediaQuery } from 'svelte/reactivity'
  import { app, type Estimate } from '../app.svelte'
  import { destination, type Point } from '../core/geo'
  import { distance } from '../format'
  import { SPOTS } from '../places'
  import { describe, sunriseTime } from '../ui/words'
  import { loadStyle } from './style'

  setWorkerUrl(workerUrl)

  let { padding }: { padding: PaddingOptions } = $props()

  const PATH_M = 250_000
  const CLOSE_ZOOM = 9
  const dark = new MediaQuery('(prefers-color-scheme: dark)')
  let container: HTMLElement
  let callout: HTMLElement
  let map = $state.raw<MapLibre | null>(null)
  let failed = $state(false)
  let attempt = $state(0)
  let locating = $state(false)

  const place = $derived(app.current?.place)
  const path = $derived(sunPath(app.current))
  const answer = $derived(app.current && describe(app.current))
  const time = $derived(app.current && sunriseTime(app.current))

  function sunPath(estimate: Estimate | null): FeatureCollection {
    if (!estimate?.terrain) return { type: 'FeatureCollection', features: [] }
    const { place, terrain, delay } = estimate
    const { ridge } = terrain.horizon
    const at = (metres: number) => {
      const { lat, lon } = destination(place, terrain.azimuth, metres)
      return [lon, lat]
    }
    const line = (part: string, length: number) => ({
      type: 'Feature' as const,
      properties: { part },
      geometry: {
        type: 'LineString' as const,
        coordinates: Array.from({ length: 26 }, (_, i) => at((length * i) / 25)),
      },
    })
    const features: FeatureCollection['features'] = [line('light', PATH_M)]
    if (delay === null || delay > 60_000) {
      features.push(line('shadow', ridge.distance), {
        type: 'Feature',
        properties: {
          part: 'ridge',
          name: `${distance(ridge.distance)} 앞 ${Math.round(ridge.height)}m`,
        },
        geometry: { type: 'Point', coordinates: at(ridge.distance) },
      })
    }
    return { type: 'FeatureCollection', features }
  }

  /** Draws the light path and lets the other spots step back while a point is chosen. */
  function drawForecast() {
    if (!map?.getLayer('spots')) return
    map.getSource<GeoJSONSource>('path')?.setData(path)
    const strength = app.current ? 0.45 : 1
    for (const layer of ['spots', 'spot-groups']) {
      map.setPaintProperty(layer, 'circle-opacity', strength)
      map.setPaintProperty(layer, 'circle-stroke-opacity', strength)
    }
    map.setPaintProperty('spot-group-counts', 'text-opacity', app.current ? 0.8 : 1)
    map.setPaintProperty('spot-names', 'text-opacity', app.current ? 0 : 1)
  }
  const duration = () => (prefersReducedMotion.current ? 0 : 700)

  onMount(() => {
    const created = new MapLibre({
      container,
      center: [127.9, 36.2],
      zoom: 6,
      minZoom: 5,
      maxZoom: 16,
      maxBounds: [
        [116, 29],
        [140, 43],
      ],
      dragRotate: false,
      attributionControl: false,
      locale: {
        'Map.Title': '해돋이 지점을 고르는 지도',
        'AttributionControl.ToggleAttribution': '지도 자료 출처',
      },
    })
    created.touchZoomRotate.disableRotation()
    created.keyboard.disableRotation()
    created.addControl(new AttributionControl({ compact: true }))
    if (container.clientWidth < 768) foldCredits()

    const layers = ['spot-groups', 'spots', 'spot-names']
    const spotAt = ({ x, y }: { x: number; y: number }) =>
      created.getLayer('spots')
        ? created.queryRenderedFeatures(
            [
              [x - 14, y - 14],
              [x + 14, y + 14],
            ],
            { layers },
          )[0]
        : undefined

    created.on('style.load', drawForecast)
    created.on('mousemove', ({ point }) => {
      created.getCanvas().style.cursor = spotAt(point) ? 'pointer' : 'crosshair'
    })
    created.on('click', async ({ point, lngLat }) => {
      const hit = spotAt(point)
      if (!hit) return app.chooseOnMap({ lat: lngLat.lat, lon: lngLat.lng })
      const { index, cluster_id: group } = hit.properties
      if (group === undefined) return app.choose(SPOTS[index])
      const zoom = await created
        .getSource<GeoJSONSource>('spots')!
        .getClusterExpansionZoom(group)
      const [lng, lat] = (hit.geometry as GeoJSON.Point).coordinates
      created.easeTo({ center: [lng, lat], zoom, duration: duration() })
    })
    map = created
    return () => created.remove()
  })

  $effect(() => {
    void attempt
    const target = map
    if (!target) return
    let stale = false
    failed = false
    loadStyle(dark.current ? 'dark' : 'light').then(
      (style) => {
        if (!stale) target.setStyle(style, { diff: false })
      },
      () => {
        if (!stale) failed = true
      },
    )
    return () => {
      stale = true
    }
  })

  $effect(() => {
    void path
    drawForecast()
  })

  $effect(() => {
    void padding
    if (map) untrack(aim)
  })

  $effect(() => {
    if (!map || !place) return
    const marker = new Marker({ element: callout, anchor: 'bottom', offset: [0, 9] })
      .setLngLat([place.lon, place.lat])
      .addTo(map)
    untrack(aim)
    return () => marker.remove()
  })

  /** Keeps the free map area centered, and the chosen point inside it. */
  function aim() {
    if (!map) return
    if (!place || isInView(map, place)) {
      map.easeTo({ padding, duration: duration() })
      return
    }
    const zoom = Math.max(map.getZoom(), CLOSE_ZOOM)
    map.easeTo({ center: [place.lon, place.lat], zoom, padding, duration: duration() })
  }

  function isInView(target: MapLibre, { lat, lon }: Point) {
    const { x, y } = target.project([lon, lat])
    const { clientWidth: width, clientHeight: height } = container
    const { left = 0, right = 0, top = 0, bottom = 0 } = padding
    const visible =
      x > left + 40 && x < width - right - 40 && y > top + 80 && y < height - bottom - 40
    return visible && target.getZoom() >= CLOSE_ZOOM - 1.5
  }

  /** The credits start open, which on a phone would cover the map with two lines of text. */
  function foldCredits() {
    const credits = container.querySelector('.maplibregl-ctrl-attrib')
    credits?.classList.remove('maplibregl-compact-show')
    credits?.removeAttribute('open')
  }

  function locate() {
    locating = true
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        locating = false
        app.choose({ name: '현재 위치', lat: coords.latitude, lon: coords.longitude })
      },
      ({ code }) => {
        locating = false
        app.notice =
          code === GeolocationPositionError.PERMISSION_DENIED
            ? '위치 권한이 꺼져 있습니다. 브라우저 설정에서 이 사이트의 위치 권한을 켜 주세요.'
            : '현재 위치를 찾지 못했습니다. 지도에서 지점을 선택해 주세요.'
      },
      { timeout: 15_000, maximumAge: 60_000 },
    )
  }

  function chooseCenter() {
    if (!map) return
    const { lat, lng } = map.getCenter()
    app.chooseOnMap({ lat, lon: lng })
  }
</script>

<div class="map" bind:this={container}></div>

<div hidden>
  <div class="callout" bind:this={callout} aria-hidden="true">
    {#if answer}
      <div class="callout__bubble">
        <answer.icon size={20} />
        <span>
          {#if time}<strong>{time}</strong>{/if}
          {answer.short}
        </span>
      </div>
      <div class="callout__point"></div>
    {/if}
  </div>
</div>

<div class="controls glass">
  <button class="icon-button" title="현재 위치" aria-label="현재 위치" disabled={locating} onclick={locate}>
    <LocateFixed size={20} />
  </button>
  <button class="icon-button" title="지도 중앙을 선택" aria-label="지도 중앙을 선택" onclick={chooseCenter}>
    <Crosshair size={20} />
  </button>
  <button class="icon-button" title="확대" aria-label="확대" onclick={() => map?.zoomIn()}>
    <Plus size={20} />
  </button>
  <button class="icon-button" title="축소" aria-label="축소" onclick={() => map?.zoomOut()}>
    <Minus size={20} />
  </button>
</div>

{#if failed}
  <div class="failure glass" role="alert">
    <p>지도를 불러오지 못했습니다.</p>
    <button class="button" onclick={() => attempt++}>다시 시도</button>
  </div>
{/if}

<style>
  .map {
    position: absolute;
    inset: 0;
    isolation: isolate;
    background: light-dark(#f2f3f0, #0c0c0c);
  }

  .map :global(.maplibregl-ctrl-bottom-right) {
    bottom: var(--map-credit-bottom, 0);
  }

  .map :global(.maplibregl-ctrl-attrib) {
    border-radius: 12px;
    background-color: var(--glass);
    color: var(--text-2);
  }

  .map :global(.maplibregl-ctrl-attrib a) {
    color: var(--text);
  }

  @media (prefers-color-scheme: dark) {
    .map :global(.maplibregl-ctrl-attrib-button) {
      filter: invert(1);
    }
  }

  .map :global(.maplibregl-canvas:focus-visible) {
    outline-offset: -4px;
  }

  .callout {
    display: grid;
    justify-items: center;
    gap: 4px;
    pointer-events: none;
  }

  .callout__bubble {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 8px 14px 8px 10px;
    border-radius: 999px;
    background: var(--glass-solid);
    box-shadow: var(--shadow);
    font-size: 1.0625rem;
    line-height: 1.3;
    white-space: nowrap;
    color: var(--text);
  }

  .callout__bubble :global(svg) {
    color: var(--sun);
  }

  .callout__bubble strong {
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .callout__point {
    width: 18px;
    height: 18px;
    border: 3px solid #ffffff;
    border-radius: 50%;
    background: var(--accent-fill);
    box-shadow: 0 1px 4px rgb(0 0 0 / 0.45);
  }

  .controls {
    position: absolute;
    top: calc(var(--inset) + env(safe-area-inset-top));
    right: calc(var(--inset) + env(safe-area-inset-right));
    display: grid;
    border-radius: 22px;
  }

  .failure {
    position: absolute;
    top: 50%;
    left: 50%;
    translate: -50% -50%;
    display: grid;
    justify-items: center;
    gap: 12px;
    padding: 20px 24px;
    border-radius: var(--radius-panel);
  }
</style>
