<script lang="ts">
  import type { Estimate } from '../estimate.svelte'
  import { focusAfter } from '../focus'
  import Spinner from './Spinner.svelte'
  import { CAUSES } from './words'

  let { estimates, done }: { estimates: Estimate[]; done: string } = $props()

  const failed = $derived(estimates.filter(({ failure, outdated }) => failure || outdated))
  const cause = $derived(failed[0]?.failure?.cause ?? failed[0]?.outdated)
  const isOnlyOld = $derived(failed.every(({ failure }) => !failure))
  const isBusy = $derived(estimates.some(({ retrying }) => retrying))
  const isReady = $derived(estimates.every(({ headline }) => headline !== 'pending'))
  let element: HTMLElement

  async function retry() {
    if (isBusy) return
    await focusAfter(Promise.all(failed.map((estimate) => estimate.retry())), () =>
      failed.length ? null : element.parentElement?.querySelector<HTMLElement>('[data-row]'),
    )
  }
</script>

<div bind:this={element} class={cause || isBusy ? 'failed' : undefined}>
  <p class={cause || isBusy ? 'message' : 'visually-hidden'} aria-live="polite">
    {#if isBusy}
      자료를 다시 받고&nbsp;있습니다.
    {:else if cause}
      {isOnlyOld ? `${failed.length}곳은 이전 예보입니다. 새 예보를 받지\u00a0못했습니다.` : `${failed.length}곳의 자료를 받지\u00a0못했습니다.`}
      {CAUSES[cause]}.
    {:else if isReady && estimates.length}
      {done}
    {/if}
  </p>
  {#if cause || isBusy}
    <button class="button button--prominent" aria-disabled={isBusy} onclick={retry}>
      {#if isBusy}<Spinner />{/if}모두 다시 시도
    </button>
  {/if}
</div>

<style>
  .failed {
    margin-bottom: 12px;
  }
</style>
