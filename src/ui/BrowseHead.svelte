<script lang="ts">
  import Search from '@lucide/svelte/icons/search'
  import X from '@lucide/svelte/icons/x'
  import { app } from '../app.svelte'
  import { finder } from '../finder.svelte'
  import Filter from './Filter.svelte'
  import Title from './Title.svelte'

  let { narrow }: { narrow: boolean } = $props()

  let field: HTMLInputElement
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

<Title />
<form role="search" onsubmit={submit} data-peek>
  <div class="field">
    <Search size="1.2em" />
    <input
      id="find"
      type="search"
      placeholder="명소, 지명, 주소"
      aria-label="명소, 지명, 주소 찾기"
      autocomplete="off"
      enterkeyhint="search"
      bind:this={field}
      bind:value={app.listing.query}
      onfocus={() => (finder.focused = true)}
      oninput={() => {
        app.listing.all = false
        showResults()
      }}
    />
    {#if app.listing.query}
      <button type="button" class="icon-button" aria-label="검색어 지우기" title="검색어 지우기" onclick={clear}>
        <X size="1.1em" />
      </button>
    {/if}
  </div>
</form>

{#if !narrow}<Filter />{/if}

<style>
  .field {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    margin-top: 12px;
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
</style>
