<script lang="ts">
  import LocateFixed from '@lucide/svelte/icons/locate-fixed'
  import MapPinPlus from '@lucide/svelte/icons/map-pin-plus'
  import Minus from '@lucide/svelte/icons/minus'
  import Plus from '@lucide/svelte/icons/plus'
  import { app } from '../app.svelte'
  import { watchFocus } from '../focus'
  import Spinner from '../ui/Spinner.svelte'

  let {
    bottom = $bindable(),
    covered,
    limit,
    canZoomIn,
    canZoomOut,
    onzoom,
    oncenter,
  }: {
    /** How far down the controls reach, for the camera. */
    bottom: number
    covered: boolean
    /** Where the sheet begins; buttons that would lie half behind it leave. */
    limit: number
    canZoomIn: boolean
    canZoomOut: boolean
    onzoom: (by: 1 | -1) => void
    oncenter: () => void
  } = $props()

  const LIMIT_MS = 15_000
  let locating = $state(false)
  let searches = 0
  let element: HTMLElement
  let height = $state(0)

  $effect(() => {
    bottom = height + element.offsetTop
  })

  const isAllowed = () =>
    navigator.permissions?.query({ name: 'geolocation' }).then(
      ({ state }) => state === 'granted',
      () => false,
    )

  /** Pressing again stops the search; the browser may still answer, but nobody listens. */
  async function locate() {
    const search = ++searches
    locating = !locating
    if (!locating) return
    const view = app.arrival
    const hasMoved = watchFocus()
    const isStillWanted = () => search === searches && app.arrival === view
    if (!(await isAllowed())) {
      app.notices.tell('현재 위치로 해돋이를 계산합니다. 구름 예보를 받으려고 이 위치를 약 1km 단위로 Open-\u2060Meteo에\u00a0보냅니다.')
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (search === searches) locating = false
        const isBusy = hasMoved()
        if (!isStillWanted()) return
        const choose = () => app.chooseLocated({ lat: coords.latitude, lon: coords.longitude }, coords.accuracy)
        if (!isBusy) return choose()
        app.notices.tell('현재 위치를 찾았습니다.', { label: '해돋이 보기', run: choose })
      },
      ({ code }) => {
        hasMoved()
        if (search === searches) locating = false
        if (!isStillWanted()) return
        app.notices.tell(
          code === GeolocationPositionError.PERMISSION_DENIED
            ? '위치 권한이 꺼져\u00a0있습니다. 브라우저 설정에서 켜거나 지점을\u00a0검색해\u00a0주세요.'
            : '현재 위치를 찾지\u00a0못했습니다. 지도에서 지점을 누르거나 검색해\u00a0주세요.',
        )
      },
      { timeout: LIMIT_MS, maximumAge: 60_000 },
    )
  }
</script>

<div
  bind:this={element}
  bind:offsetHeight={height}
  class={['controls', covered && 'controls--covered']}
  inert={covered}
>
  <div class="glass" data-cover>
    <button
      class="icon-button"
      title={locating ? '위치 찾기 취소' : '현재 위치의 해돋이 보기'}
      aria-label={locating ? '위치 찾기 취소' : '현재 위치의 해돋이 보기'}
      aria-busy={locating}
      onclick={locate}
    >
      {#if locating}<Spinner icon={LocateFixed} stops />{:else}<LocateFixed size="1.2em" />{/if}
    </button>
  </div>
  {#if app.hasMap}
    <div class="glass" data-cover>
      <button class="center" title="지도 중앙의 지점 고르기" aria-label="중앙 선택, 지도 중앙의 지점 고르기" onclick={oncenter}>
        <MapPinPlus size="1.2em" />
        <span>중앙 선택</span>
      </button>
    </div>
    <div data-cover class={['glass zoom', bottom > limit && 'zoom--covered']} inert={bottom > limit} role="group" aria-label="확대와 축소">
      <button
        class="icon-button"
        title="확대"
        aria-label="확대"
        aria-disabled={!canZoomIn}
        onclick={() => onzoom(1)}
      >
        <Plus size="1.2em" />
      </button>
      <button
        class="icon-button"
        title="축소"
        aria-label="축소"
        aria-disabled={!canZoomOut}
        onclick={() => onzoom(-1)}
      >
        <Minus size="1.2em" />
      </button>
    </div>
  {/if}
  <p class="visually-hidden" role="status">{locating ? '위치를 찾고\u00a0있습니다' : ''}</p>
</div>

<style>
  .controls {
    position: absolute;
    z-index: 1;
    top: calc(var(--inset) + env(safe-area-inset-top));
    right: calc(var(--inset) + env(safe-area-inset-right));
    display: grid;
    gap: 8px;
    transition: opacity var(--change);
  }

  .zoom {
    transition: opacity var(--change);
  }

  .controls--covered,
  .zoom--covered {
    opacity: 0;
  }

  .glass {
    display: grid;
    justify-items: center;
    width: 46px;
    border-radius: 23px;
  }

  .center {
    display: grid;
    justify-items: center;
    align-content: center;
    gap: 2px;
    width: 44px;
    min-height: 60px;
    padding: 4px 0 8px;
    border-radius: 22px;
    font-size: min(0.75rem, 18px);
    font-weight: 600;
    line-height: 1.15;
    text-align: center;
  }

  .center :global(svg) {
    font-size: 1.0625rem;
  }

  .center span {
    width: 2.2em;
  }

  .center:hover {
    background: var(--fill-hover);
  }

  .center:active {
    background: var(--fill-pressed);
  }
</style>
