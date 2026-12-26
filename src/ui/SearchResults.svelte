<script lang="ts">
  import Bookmark from '@lucide/svelte/icons/bookmark'
  import MapPin from '@lucide/svelte/icons/map-pin'
  import Sunrise from '@lucide/svelte/icons/sunrise'
  import { tick } from 'svelte'
  import { app } from '../app.svelte'
  import { finder, MIN_LETTERS } from '../finder.svelte'
  import { matching, samePlace, settled, similarSpots, spotKey, SPOTS, spotsNear } from '../places'
  import PlaceRow from './PlaceRow.svelte'
  import { NOMINATIM, PHOTON } from './services'
  import Spinner from './Spinner.svelte'
  import { CAUSES } from './words'

  const FIRST_ROWS = 8
  const AROUND_M = 20_000

  const query = $derived(app.listing.query)
  const saved = $derived(matching(app.saved.places, query))
  const spots = $derived(app.spots.filter((spot) => !saved.some((place) => samePlace(place, spot))))
  const elsewhere = $derived(app.isNarrowed ? matching(SPOTS, query).length : 0)
  const rows = $derived(app.listing.all ? spots : spots.slice(0, FIRST_ROWS))
  const found = $derived(finder.found ?? [])
  const around = $derived(!spots.length && found.length ? spotsNear(found[0], AROUND_M, FIRST_ROWS) : [])
  const isDone = $derived(!finder.searching)
  let list = $state<HTMLElement>()
  const total = $derived(saved.length + spots.length + found.length)
  const similar = $derived(isDone && !total && !elsewhere ? similarSpots(query) : [])
  const spoken = $derived.by(() => {
    if (finder.searching) return ''
    if (finder.failure) return `명소 ${spots.length}곳. 지명과 주소는 찾지\u00a0못했습니다. ${CAUSES[finder.failure]}.`
    return `결과 ${total}건`
  })

  async function showRest() {
    const first = rows.length
    app.listing.all = true
    await tick()
    list?.querySelectorAll<HTMLElement>('.row')[first]?.focus()
  }

  const showList = () => {
    app.listing.query = ''
    document.querySelector<HTMLElement>('[data-view-title]')?.focus()
  }
</script>

<h2 class={total ? 'visually-hidden' : 'heading'}>찾은 결과</h2>
<p class="visually-hidden" aria-live="polite">{spoken}</p>

{#if app.isNarrowed && (saved.length || found.length || (finder.failure && elsewhere > spots.length))}
  <p class="footnote scope">
    지역과 종류는 명소에만 적용합니다.
    {#if elsewhere > spots.length}전국에는 이 이름의 명소가 {elsewhere}곳&nbsp;있습니다.{/if}
  </p>
  {#if elsewhere > spots.length}<button class="button" onclick={() => app.widen()}>전국에서 보기</button>{/if}
{/if}
<div data-results>
  {#if saved.length}
    <h3>저장한 지점</h3>
    <ul>
      {#each saved as place (spotKey(place))}<li><PlaceRow {place} icon={Bookmark} filled result /></li>{/each}
    </ul>
  {/if}
  {#if spots.length}
    <h3>명소 {spots.length}곳</h3>
    <ul bind:this={list}>
      {#each rows as spot (spotKey(spot))}<li><PlaceRow place={spot} icon={Sunrise} result /></li>{/each}
    </ul>
    {#if spots.length > rows.length}
      <button class="button" onclick={showRest}>나머지 {spots.length - rows.length}곳 보기</button>
    {/if}
  {/if}
  {#if found.length}
    <h3>지명과 주소</h3>
    <ul>
      {#each found as place, i (i)}<li><PlaceRow {place} icon={MapPin} result /></li>{/each}
    </ul>
  {/if}
  {#if around.length}
    <h3>{found[0].name} 근처 명소</h3>
    <ul>
      {#each around as spot (spotKey(spot))}<li><PlaceRow place={spot} icon={Sunrise} result /></li>{/each}
    </ul>
  {/if}

  {#if finder.searching}
    <p class="message wait"><Spinner />지명과 주소를 찾고&nbsp;있습니다</p>
  {:else if finder.failure}
    <p class="message" tabindex="-1">지명과 주소를 찾지&nbsp;못했습니다. {CAUSES[finder.failure]}.</p>
    <div class="choices">
      <button class="button button--prominent" onclick={() => finder.searchNow()}>다시 찾기</button>
      <button class="button" onclick={showList}>명소 목록 보기</button>
    </div>
  {:else if settled(query).length < MIN_LETTERS}
    <p class="message">두 글자부터 지명과 주소도 찾습니다.</p>
  {:else if !total && elsewhere}
    <p class="message" tabindex="-1">고른 지역과 종류에는 없지만 전국에는 “{query.trim()}” 명소가 {elsewhere}곳&nbsp;있습니다.</p>
    <button class="button" onclick={() => app.widen()}>전국에서 보기</button>
  {:else if !total}
    <p class="message" tabindex="-1">“{query.trim()}” 결과가&nbsp;없습니다.</p>
    {#if similar.length}
      <h3>혹시 이곳인가요?</h3>
      <ul>
        {#each similar as spot (spotKey(spot))}<li><PlaceRow place={spot} icon={Sunrise} result /></li>{/each}
      </ul>
    {/if}
    <button class="button" onclick={showList}>명소 목록 보기</button>
  {/if}
</div>
<p class="footnote source">
  지명과 주소를 찾으려고 검색어를 외부 지도 <a href={PHOTON} target="_blank" rel="noreferrer">Photon</a>에&nbsp;보냅니다. 엔터나 검색 키, 다시 찾기를 누르면
  <a href={NOMINATIM} target="_blank" rel="noreferrer">OpenStreetMap</a>에도 보냅니다.
  최근에 찾은 지점은 이 브라우저에만&nbsp;저장합니다.
</p>

<style>
  .heading {
    margin-top: 20px;
  }

  h3 {
    margin: 20px 0 8px;
    font-size: 1.328rem;
    font-weight: 700;
    line-height: 1.35;
  }

  .wait {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .choices {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .scope {
    margin: 12px 0;
  }

  .source {
    margin-top: 28px;
  }
</style>
