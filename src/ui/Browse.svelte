<script lang="ts">
  import History from '@lucide/svelte/icons/history'
  import Sunrise from '@lucide/svelte/icons/sunrise'
  import { untrack } from 'svelte'
  import { app } from '../app.svelte'
  import { finder } from '../finder.svelte'
  import { REGIONS, settled, spotKey } from '../places'
  import Filter from './Filter.svelte'
  import PlaceRow from './PlaceRow.svelte'
  import SearchResults from './SearchResults.svelte'

  /** On a phone the filter moves with the list, so the head leaves more of the sheet to it. */
  let { narrow }: { narrow: boolean } = $props()

  const isSearch = $derived(settled(app.listing.query) !== '')
  const byRegion = $derived(REGIONS.map((region) => ({ region, spots: app.spots.filter((spot) => spot.region === region) })).filter(
      ({ spots }) => spots.length,
    ),
  )
  const areaName = $derived(app.listing.region || '전국')

  const showsRecent = $derived(finder.focused && !app.listing.query && app.recent.places.length > 0)

  function forget() {
    app.recent.forget()
    document.querySelector<HTMLElement>('#find')?.focus()
  }

  $effect(() => {
    void app.arrival
    finder.focused = false
  })

  $effect(() => {
    const { query } = app.listing
    untrack(() => finder.follow(query))
  })
</script>

{#if showsRecent}
  <div class="recent">
    <h2 class="heading">최근에 찾은 지점</h2>
    <button class="link" onclick={forget}>지우기</button>
  </div>
  <ul>
    {#each app.recent.places as place (spotKey(place))}
      <li><PlaceRow {place} icon={History} result /></li>
    {/each}
  </ul>
{/if}
{#if narrow}<Filter />{/if}
{#if isSearch}
  <SearchResults />
{:else}
  {#if app.listing.query}
    <p class="message">두 글자부터 지명과 주소도 찾습니다.</p>
  {/if}
  <p class="count footnote" aria-live="polite">{areaName} 명소 {app.spots.length}곳</p>
  {#if !app.spots.length}
    <p class="message">이 지역에는 고른 종류의 명소가&nbsp;없습니다.</p>
    <button class="button" onclick={() => (app.listing.kind = '')}>모든 종류 보기</button>
  {/if}
  {#each byRegion as { region, spots } (region)}
    <h2 class="heading">{region}</h2>
    <ul>
      {#each spots as spot (spotKey(spot))}
        <li><PlaceRow place={spot} icon={Sunrise} /></li>
      {/each}
    </ul>
  {/each}
{/if}

<style>
  .recent {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .recent .heading,
  .count + .heading {
    margin-top: 20px;
  }

  .count {
    margin-top: 4px;
  }
</style>
