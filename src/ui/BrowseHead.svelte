<script lang="ts">
  import Search from '@lucide/svelte/icons/search'
  import X from '@lucide/svelte/icons/x'
  import type { Tab } from '../address'
  import { app, MAX_COMPARED } from '../app.svelte'
  import { KINDS, REGIONS } from '../places'
  import { finder } from '../finder.svelte'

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

  function submit(event: SubmitEvent) {
    event.preventDefault()
    void finder.searchNow()
  }

  function clear() {
    app.listing.query = ''
    field.focus()
  }
</script>

<h1 class="title" tabindex="-1" data-view-title>{title}</h1>
<form role="search" onsubmit={submit}>
  <p class="footnote"><label for="find">지점 찾기</label> <span id="find-hint">지도를 눌러 골라도 됩니다</span></p>
  <div class="field" data-peek>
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

<div class="segments" role="group" aria-label="목록" data-below-peek>
  {#each TABS as { key, label } (key)}
    <button aria-pressed={app.listing.tab === key} onclick={() => app.show(key)}>
      {label}{#if key === 'compare'}<span class="count">{app.comparison.places.length}/{MAX_COMPARED}</span>{/if}
    </button>
  {/each}
</div>

{#if app.listing.tab === 'spots'}
  <div class="filter" data-below-peek>
    <label>
      <span class="footnote">지역</span>
      <select bind:value={app.listing.region}>
        <option value="">전국</option>
        {#each REGIONS as name (name)}<option>{name}</option>{/each}
      </select>
    </label>
    <label>
      <span class="footnote">종류</span>
      <select bind:value={app.listing.kind}>
        <option value="">전체</option>
        {#each Object.entries(KINDS) as [key, label] (key)}<option value={key}>{label}</option>{/each}
      </select>
    </label>
  </div>
{/if}

<style>
  .title {
    padding-right: 40px;
  }

  label {
    margin-right: 6px;
    font-weight: 600;
    color: var(--text);
  }

  form {
    margin-top: 2px;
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
    margin-left: 0.3em;
    white-space: nowrap;
    font-weight: 400;
    color: var(--text-2);
  }

  .filter {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 9.5rem), 1fr));
    gap: 8px;
    margin-top: 8px;
  }

  .filter label {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  select {
    flex: 1;
    min-width: 0;
  }
</style>
