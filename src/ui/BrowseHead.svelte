<script lang="ts">
  import Search from '@lucide/svelte/icons/search'
  import X from '@lucide/svelte/icons/x'
  import type { Tab } from '../address'
  import { app, MAX_COMPARED } from '../app.svelte'
  import { finder } from '../finder.svelte'
  import Filter from './Filter.svelte'
  import { NOMINATIM, PHOTON } from './services'

  let { narrow }: { narrow: boolean } = $props()

  const TABS: { key: Tab; label: string }[] = [
    { key: 'spots', label: '명소' },
    { key: 'saved', label: '저장' },
    { key: 'compare', label: '비교' },
  ]
  let field: HTMLInputElement
  const title = $derived.by(() => {
    if (app.listing.tab === 'saved') return `저장한 지점 ${app.saved.places.length}곳`
    return app.listing.tab === 'compare' ? '지점 비교' : '해돋이가 보일까요?'
  })

  const isSearching = $derived(finder.focused || app.listing.query !== '')
  function submit(event: SubmitEvent) {
    event.preventDefault()
    void finder.searchNow()
  }

  /** New results start at their top; with large text the field moves up to leave room for them. */
  function showResults() {
    const { scroller } = app
    if (!scroller) return
    const above = scroller.contains(field) ? field.getBoundingClientRect().top - scroller.getBoundingClientRect().top : 0
    scroller.scrollTop = above ? scroller.scrollTop + above - 12 : 0
  }

  function clear() {
    app.listing.query = ''
    field.focus()
  }
</script>

<h1 class="title" tabindex="-1" data-view-title>{title}</h1>
<form role="search" onsubmit={submit}>
  <p class="footnote">
    <label for="find">지점 찾기</label>
    <span id="find-hint">
      {#if isSearching}
        외부 <span class="what">지도</span> <a href={PHOTON} target="_blank" rel="noreferrer">Photon</a>,
        <a href={NOMINATIM} target="_blank" rel="noreferrer">OpenStreetMap</a>
      {:else}
        {app.hasMap ? '지도를 눌러 골라도\u00a0됩니다' : '이름이나 주소로 찾습니다'}
      {/if}
    </span>
  </p>
  <div class="field">
    <Search size="1.2em" />
    <input
      id="find"
      type="search"
      placeholder="명소, 지명, 주소"
      aria-describedby="find-hint"
      autocomplete="off"
      enterkeyhint="search"
      bind:this={field}
      bind:value={app.listing.query}
      onfocus={() => (finder.focused = true)}
      oninput={() => {
        app.listing.all = false
        showResults()
        if (app.listing.tab !== 'spots') app.listing.tab = 'spots'
      }}
    />
    {#if app.listing.query}
      <button type="button" class="icon-button" aria-label="검색어 지우기" title="검색어 지우기" onclick={clear}>
        <X size="1.1em" />
      </button>
    {/if}
  </div>
</form>

<div class="segments" role="group" aria-label="목록" data-peek>
  {#each TABS as { key, label } (key)}
    <button aria-pressed={app.listing.tab === key} onclick={() => app.show(key)}>
      {label}{#if key === 'compare'}{' '}<span class="count">{app.comparison.places.length}/{MAX_COMPARED}</span>{/if}
    </button>
  {/each}
</div>

{#if !narrow && app.listing.tab === 'spots'}<Filter />{/if}

<style>
  .title {
    padding-right: 40px;
  }

  label {
    margin-right: 8px;
    font-weight: 600;
    color: var(--text);
  }

  /* The sentence keeps to one line on the smallest phones, so the field stays under the finger. */
  @media (max-width: 340px) {
    .what {
      display: none;
    }
  }

  .field {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    margin-top: 4px;
    padding-left: 12px;
    border: 1px solid var(--control-edge);
    border-radius: var(--radius-field);
    background: var(--fill);
    color: var(--text-2);
  }

  .field:has(input:focus-visible) {
    outline: 3px solid var(--accent);
    outline-offset: 1px;
  }

  input {
    flex: 1;
    min-width: 0;
    min-height: 44px;
    border: 0;
    outline: 0;
    background: none;
    color: var(--text);
    appearance: none;
  }

  input::placeholder {
    color: var(--text-2);
    opacity: 1;
  }

  input::-webkit-search-cancel-button {
    display: none;
  }

  .segments {
    margin-top: 12px;
  }

  .count {
    display: inline-block;
    white-space: nowrap;
    font-weight: 400;
  }

</style>
