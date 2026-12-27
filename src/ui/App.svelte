<script lang="ts">
  import { MediaQuery } from 'svelte/reactivity'
  import { innerHeight } from 'svelte/reactivity/window'
  import { app } from '../app.svelte'
  import { subjectOf } from '../address'
  import { keepFocus } from '../focus'
  import { recallForTab, storeForTab } from '../storage'
  import type { Stop } from './sheet.svelte'
  import MapView from '../map/MapView.svelte'
  import Browse from './Browse.svelte'
  import BrowseHead from './BrowseHead.svelte'
  import DateControl from './DateControl.svelte'
  import Maker from './Maker.svelte'
  import Notice from './Notice.svelte'
  import Panel from './Panel.svelte'
  import PlaceView from './PlaceView.svelte'
  import ViewHeader from './ViewHeader.svelte'

  const INSET = 12
  /** Height of the map credits in the corner of a wide window. */
  const CREDITS_PX = 24
  /** The large sheet covers the map anyway, so the camera stays as it was for the middle one. */
  const WIDEST_SHARE = 0.79
  const SMALL_BAR = 46 + 2 * INSET

  const narrow = new MediaQuery('(max-width: 767px)')
  const left = recallForTab('panel') as { stop: Stop; folded: boolean; subject: string } | null
  /** The size belongs to what was shown, so a link opened later starts with its own. */
  const isReturning = left?.subject === subjectOf(location.hash)
  const firstStop = app.current || app.listing.tab !== 'spots' ? 'half' : 'peek'
  let stop = $state<Stop>(isReturning ? left!.stop : firstStop)
  let sheetHeight = $state(0)
  let folded = $state(left?.folded ?? false)
  let dateHeight = $state(46)
  let barHeight = $state(46)
  let panelSpace = $state(0)
  let controlsSpace = $state(0)
  let safeTop = $state(0)
  let noticeHeight = $state(0)

  const windowHeight = $derived(innerHeight.current ?? 0)
  const top = $derived(dateHeight + 2 * INSET + safeTop)
  const covered = $derived(narrow.current && stop === 'full')
  /** Above the sheet; where no room is left there, it lies over the sheet and never over the date. */
  const noticeBottom = $derived.by(() => {
    if (!narrow.current) return null
    const lowest = windowHeight - safeTop - barHeight - noticeHeight - 2 * INSET
    return covered ? INSET : Math.max(INSET, Math.min(sheetHeight + INSET, lowest))
  })
  /** With large text a notice may reach up to the row below the date. */
  const noticeIsTall = $derived(
    noticeBottom !== null && noticeHeight > 0 && windowHeight - noticeBottom - noticeHeight < top - INSET,
  )
  const padding = $derived(
    narrow.current
      ? { top, right: INSET, bottom: Math.min(sheetHeight, windowHeight * WIDEST_SHARE) + INSET, left: INSET }
      : { top, right: controlsSpace, bottom: 40, left: folded ? INSET : panelSpace },
  )

  const freeLeft = $derived.by(() => {
    if (narrow.current) return 'var(--inset)'
    if (folded) return 'calc(46px + 2 * var(--inset) + env(safe-area-inset-left))'
    return 'var(--panel-space)'
  })

  $effect(() => {
    document.title = app.title
  })

  /** A reload of the page opens the panel as it was. */
  $effect(() => {
    void [app.current, app.listing.tab]
    storeForTab('panel', { stop, folded, subject: subjectOf(location.hash) })
  })
</script>

<main
  {@attach keepFocus}
  style:--free-left={freeLeft}
  style:--map-credit-bottom={narrow.current ? `${sheetHeight}px` : '0px'}
>
  <div class="measure" style:width="var(--panel-space)" bind:offsetWidth={panelSpace}></div>
  <div class="measure" style:width="var(--controls-space)" bind:offsetWidth={controlsSpace}></div>
  <div class="measure" style:width="env(safe-area-inset-top)" bind:offsetWidth={safeTop}></div>
  <DateControl bind:height={dateHeight} bind:barHeight covered={covered || noticeIsTall} />
  <Notice {top} bottom={noticeBottom} bind:height={noticeHeight} />
  <Panel
    narrow={narrow.current}
    top={SMALL_BAR + safeTop}
    bind:stop
    bind:height={sheetHeight}
    bind:folded
    view={app.current ? 'place' : app.listing.tab}
  >
    {#snippet head()}
      {#if app.current}
        <ViewHeader title={app.current.place.name} detail={app.current.place.detail} />
      {:else}
        <BrowseHead narrow={narrow.current} />
      {/if}
    {/snippet}
    {#if app.current}
      <PlaceView estimate={app.current} />
    {:else}
      <Browse narrow={narrow.current} />
    {/if}
  </Panel>
  <MapView {padding} {covered} fold={narrow.current} />
  <Maker
    bottom={narrow.current ? sheetHeight + INSET : CREDITS_PX + INSET}
    hidden={covered || (narrow.current && (app.current !== null || noticeHeight > 0))}
  />
</main>

<style>
  main {
    position: fixed;
    inset: 0;
    isolation: isolate;
  }

  .measure {
    position: absolute;
    height: 0;
    visibility: hidden;
  }
</style>
