<script lang="ts">
  import type { Estimate } from '../estimate.svelte'
  import Spinner from './Spinner.svelte'
  import { describe, doubts, type Doubt } from './words'

  let { estimate, known = [] }: { estimate: Estimate; known?: Doubt[] } = $props()

  const answer = $derived(describe(estimate))
  const doubt = $derived(doubts(estimate, known).join(', '))
</script>

<span class="outlook">
  {#if estimate.headline === 'pending'}
    <Spinner />
  {:else}
    <span class={['glyph', `tone-${answer.tone}`]}><answer.icon size="1.2em" /></span>
  {/if}
  <span class="short">{answer.short}</span>
</span>
{#if doubt}<span class="footnote doubt">{doubt}</span>{/if}

<style>
  .outlook {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .glyph {
    display: flex;
  }

  .doubt {
    line-height: 1.3;
  }

  .short {
    font-weight: 600;
    white-space: nowrap;
  }
</style>
