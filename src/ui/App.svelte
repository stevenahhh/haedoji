<script lang="ts">
  import X from '@lucide/svelte/icons/x'
  import { MediaQuery } from 'svelte/reactivity'
  import { app } from '../app.svelte'
  import MapView from '../map/MapView.svelte'
  import Browse from './Browse.svelte'
  import Compare from './Compare.svelte'
  import DateControl from './DateControl.svelte'
  import Panel from './Panel.svelte'
  import PlaceView from './PlaceView.svelte'

  const narrow = new MediaQuery('(max-width: 767px)')
  let sheetHeight = $state(0)

  const padding = $derived(
    narrow.current
      ? { top: 64, right: 0, bottom: Math.min(sheetHeight, innerHeight * 0.55), left: 0 }
      : { top: 64, right: 0, bottom: 0, left: 404 },
  )
</script>

<main>
  <h1 class="visually-hidden">해돋이</h1>
  <MapView {padding} />
  <Panel narrow={narrow.current} bind:height={sheetHeight}>
    {#if app.view === 'place' && app.current}
      <PlaceView estimate={app.current} />
    {:else if app.view === 'compare'}
      <Compare />
    {:else}
      <Browse />
    {/if}
  </Panel>
  <DateControl />

  <div class="notice-area" role="status">
    {#if app.notice}
      <div class="notice glass">
        <p>{app.notice}</p>
        <button class="icon-button" aria-label="안내 닫기" onclick={() => (app.notice = null)}>
          <X size={20} />
        </button>
      </div>
    {/if}
  </div>
</main>

<style>
  main {
    position: fixed;
    inset: 0;
    --map-credit-bottom: 0;
  }

  .notice-area {
    position: absolute;
    top: calc(72px + env(safe-area-inset-top));
    left: 404px;
    right: 72px;
    display: grid;
    justify-items: center;
    pointer-events: none;
  }

  .notice {
    display: flex;
    align-items: center;
    gap: 8px;
    max-width: 30rem;
    padding: 8px 8px 8px 16px;
    border-radius: 22px;
    pointer-events: auto;
  }

  @media (max-width: 767px) {
    main {
      --map-credit-bottom: 84px;
    }

    .notice-area {
      left: var(--inset);
    }
  }
</style>
