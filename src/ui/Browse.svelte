<script lang="ts">
  import Bookmark from '@lucide/svelte/icons/bookmark'
  import MapPin from '@lucide/svelte/icons/map-pin'
  import Search from '@lucide/svelte/icons/search'
  import Sunrise from '@lucide/svelte/icons/sunrise'
  import X from '@lucide/svelte/icons/x'
  import { app, MAX_COMPARED } from '../app.svelte'
  import {
    findSpots,
    REGIONS,
    searchOnRequest,
    searchPlaces,
    SPOTS,
    type Place,
  } from '../places'

  const TYPING_PAUSE_MS = 400
  let query = $state('')
  let list = $state<'spots' | 'saved'>('spots')
  let region = $state('')
  let found = $state.raw<Place[] | null>(null)
  let searchFailed = $state(false)
  let secondSearch: AbortController | null = null

  const wanted = $derived(query.trim())
  const matches = $derived(findSpots(wanted))
  const spots = $derived(region ? SPOTS.filter((spot) => spot.region === region) : SPOTS)

  $effect(() => {
    const text = wanted
    secondSearch?.abort()
    found = null
    searchFailed = false
    if (text.length < 2) return
    const request = new AbortController()
    const timer = setTimeout(async () => {
      try {
        found = await searchPlaces(text, AbortSignal.any([request.signal, AbortSignal.timeout(10_000)]))
      } catch {
        searchFailed = !request.signal.aborted
      }
    }, TYPING_PAUSE_MS)
    return () => {
      clearTimeout(timer)
      request.abort()
    }
  })

  async function searchAgain() {
    const request = new AbortController()
    secondSearch = request
    searchFailed = false
    try {
      const signal = AbortSignal.any([request.signal, AbortSignal.timeout(10_000)])
      found = await searchOnRequest(wanted, signal)
    } catch {
      if (!request.signal.aborted) searchFailed = true
    }
  }
</script>

{#snippet row(place: Place, Icon: typeof MapPin)}
  <li>
    <button class="row" onclick={() => app.choose(place)}>
      <Icon size={20} />
      <span class="row__text">
        <span class="row__title">{place.name}</span>
        {#if place.detail}<span class="footnote">{place.detail}</span>{/if}
      </span>
    </button>
  </li>
{/snippet}

<label class="search">
  <Search size={20} />
  <span class="visually-hidden">장소 검색</span>
  <input
    type="search"
    placeholder="명소, 지명, 주소 검색"
    autocomplete="off"
    enterkeyhint="search"
    bind:value={query}
  />
  {#if query}
    <button type="button" class="search__clear" aria-label="검색어 지우기" onclick={() => (query = '')}>
      <X size={18} />
    </button>
  {/if}
</label>

{#if wanted}
  {#if matches.length}
    <h2 class="heading">해돋이 명소</h2>
    <ul>
      {#each matches as spot (spot.name + spot.lat)}{@render row(spot, Sunrise)}{/each}
    </ul>
  {/if}
  <div aria-live="polite">
    {#if searchFailed}
      <p class="message">장소를 검색하지 못했습니다. 명소 목록과 지도는 그대로 쓸 수 있습니다.</p>
      <button class="button" onclick={searchAgain}>다시 검색</button>
    {:else if found?.length}
      <h2 class="heading">장소</h2>
      <ul>
        {#each found as place, i (i)}{@render row(place, MapPin)}{/each}
      </ul>
    {:else if found && !matches.length}
      <p class="message">“{wanted}” 검색 결과가 없습니다. 시나 군 이름을 함께 입력해 보세요.</p>
    {:else if !found && wanted.length >= 2}
      <p class="message">검색하고 있습니다</p>
    {/if}
  </div>
{:else}
  <div class="segments" role="group" aria-label="목록">
    <button aria-pressed={list === 'spots'} onclick={() => (list = 'spots')}>해돋이 명소</button>
    <button aria-pressed={list === 'saved'} onclick={() => (list = 'saved')}>저장한 곳</button>
  </div>

  {#if app.compared.length}
    <button class="button button--wide" onclick={() => (app.view = 'compare')}>
      비교 목록 보기 {app.compared.length}/{MAX_COMPARED}
    </button>
  {/if}

  {#if list === 'spots'}
    <div class="filter">
      <h2 class="heading">명소 {spots.length}곳</h2>
      <select aria-label="지역" bind:value={region}>
        <option value="">전국</option>
        {#each REGIONS as name (name)}<option>{name}</option>{/each}
      </select>
    </div>
    <ul>
      {#each spots as spot (spot.name + spot.lat)}{@render row(spot, Sunrise)}{/each}
    </ul>
  {:else if app.saved.length}
    <ul>
      {#each app.saved as place (`${place.lat},${place.lon}`)}{@render row(place, Bookmark)}{/each}
    </ul>
  {:else}
    <p class="message">
      저장한 곳이 없습니다. 지도에서 지점을 선택하고 저장을 누르면 여기에 나타납니다.
    </p>
  {/if}
{/if}

<style>
  .search {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    padding-left: 12px;
    border-radius: var(--radius-field);
    background: var(--fill);
    color: var(--text-2);
  }

  .search:focus-within {
    outline: 3px solid var(--accent);
    outline-offset: 2px;
  }

  .search input {
    flex: 1;
    min-width: 0;
    height: 44px;
    border: 0;
    outline: 0;
    background: none;
    color: var(--text);
    appearance: none;
  }

  .search input::placeholder {
    color: var(--text-2);
    opacity: 1;
  }

  .search input::-webkit-search-cancel-button {
    display: none;
  }

  .search__clear {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
  }

  .segments {
    margin-top: 16px;
  }

  .filter {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 12px;
  }

  .filter .heading {
    margin: 0;
  }

  select {
    min-height: 44px;
    padding: 0 8px;
    border: 0;
    border-radius: var(--radius-field);
    background: transparent;
    color: var(--accent);
    font: inherit;
  }

  select option {
    background: var(--glass-solid);
    color: var(--text);
  }

  .button--wide {
    margin-top: 12px;
  }
</style>
