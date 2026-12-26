<script lang="ts">
  import X from '@lucide/svelte/icons/x'
  import { app, type Estimate } from '../app.svelte'
  import { describe, sunriseTime, terrainReason } from './words'

  let { estimate }: { estimate: Estimate } = $props()

  const answer = $derived(describe(estimate))
  const time = $derived(sunriseTime(estimate))
</script>

<li>
  <button class="open" onclick={() => app.choose(estimate.place)}>
    <span class="name">{estimate.place.name}</span>
    <span class="answer">
      <answer.icon size={20} />
      <span>{time ? `약 ${time}` : ''} {answer.short}</span>
    </span>
    <span class="footnote">{terrainReason(estimate)?.text ?? ''}</span>
  </button>
  {#if estimate.failure}
    <button class="button" onclick={() => estimate.load()}>다시 시도</button>
  {/if}
  <button
    class="icon-button"
    aria-label="{estimate.place.name} 비교에서 빼기"
    title="비교에서 빼기"
    onclick={() => app.toggleCompared(estimate)}
  >
    <X size={20} />
  </button>
</li>

<style>
  li {
    display: flex;
    align-items: center;
    gap: 8px;
    border-bottom: 1px solid var(--separator);
  }

  .open {
    flex: 1;
    min-width: 0;
    display: grid;
    gap: 2px;
    padding: 12px 0;
    text-align: left;
  }

  .open:hover .name {
    color: var(--accent);
  }

  .open:active {
    opacity: 0.6;
  }

  .name {
    font-weight: 600;
  }

  .answer {
    display: flex;
    align-items: center;
    gap: 6px;
    font-variant-numeric: tabular-nums;
  }

  .answer :global(svg) {
    color: var(--sun);
  }
</style>
