<script lang="ts">
  import type { PaddingOptions } from 'maplibre-gl'
  import type { Cause } from '../estimate.svelte'
  import Spinner from '../ui/Spinner.svelte'
  import { CAUSES } from '../ui/words'

  let {
    padding,
    loading,
    failure,
    isRetrying,
    tilesFailed,
    onretry,
  }: {
    padding: PaddingOptions
    loading: boolean
    failure: Cause | null
    isRetrying: boolean
    tilesFailed: boolean
    onretry: () => void
  } = $props()
</script>

<div
  class="area"
  data-map-status
  style:top="{padding.top}px"
  style:right="{padding.right}px"
  style:bottom="{padding.bottom}px"
  style:left="{padding.left}px"
>
  {#if failure}
    <div class="card glass" role="alert">
      <p>{isRetrying ? '지도를 불러오고\u00a0있습니다.' : `지도를 불러오지\u00a0못했습니다. ${CAUSES[failure]}.`}</p>
      <p class="footnote">목록과 검색은 그대로 쓸&nbsp;수&nbsp;있습니다.</p>
      {#if failure !== 'graphics'}
        <button
          class="button button--prominent"
          aria-disabled={isRetrying}
          onclick={() => !isRetrying && onretry()}
        >
          {#if isRetrying}<Spinner />{/if}다시 시도
        </button>
      {/if}
    </div>
  {:else if loading}
    <p class="card glass card--late" role="status"><Spinner />지도를 불러오고&nbsp;있습니다</p>
  {:else if tilesFailed}
    <div class="card card--low glass" role="alert">
      <p>지도 일부를 불러오지&nbsp;못했습니다.</p>
      <button class="button" onclick={onretry}>다시 시도</button>
    </div>
  {/if}
</div>

<style>
  .area {
    position: absolute;
    z-index: 1;
    display: grid;
    place-items: center;
    pointer-events: none;
  }

  .card {
    display: grid;
    justify-items: center;
    gap: 12px;
    max-width: 20rem;
    padding: 20px;
    border-radius: var(--radius-panel);
    background: var(--panel);
    text-align: center;
    pointer-events: auto;
  }

  .card--late {
    opacity: 0;
    animation: show 200ms ease-out 1s forwards;
  }

  .card--low {
    align-self: end;
    padding: 12px 16px;
  }

  @keyframes show {
    to {
      opacity: 1;
    }
  }
</style>
