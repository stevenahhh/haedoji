<script lang="ts">
  import type { Estimate } from '../estimate.svelte'
  import Spinner from '../ui/Spinner.svelte'
  import { describe, doubts, sunriseTime } from '../ui/words'

  let {
    estimate,
    element = $bindable(),
    height = $bindable(),
    width = $bindable(),
  }: { estimate: Estimate; element: HTMLElement | undefined; height: number; width: number } = $props()

  const answer = $derived(describe(estimate))
  const time = $derived(sunriseTime(estimate))
  const doubt = $derived(doubts(estimate).join(', '))
</script>

<div class="callout" bind:this={element} bind:offsetHeight={height} bind:offsetWidth={width} aria-hidden="true">
  <div class="bubble">
    {#if estimate.headline === 'pending'}
      <Spinner />
    {:else}
      <span class={['glyph', `tone-${answer.tone}`]}><answer.icon size="1.2em" /></span>
    {/if}
    <span class="text">
      <span>{#if time}<strong>약 {time}</strong>{/if} {answer.short}</span>
      {#if doubt}<span class="footnote">{doubt}</span>{/if}
    </span>
  </div>
  <div class="grip" title="끌어서 지점 옮기기"><div class="point"></div></div>
</div>

<style>
  .callout {
    display: grid;
    justify-items: center;
    pointer-events: none;
    font-family: var(--font);
  }

  .bubble {
    display: flex;
    align-items: center;
    gap: 8px;
    max-width: min(20rem, 72vw);
    padding: 8px 16px 8px 12px;
    border: 1px solid var(--edge);
    border-radius: 22px;
    background: var(--glass-solid);
    box-shadow: var(--shadow);
    font-size: min(1.0625rem, 6vw);
    line-height: 1.3;
    color: var(--text);
    animation: appear 200ms ease-out;
  }

  /* The answer belongs to the old point, so it leaves while another one is looked for. */
  .bubble:global(.bubble--folded),
  :global(.callout--dragged) .bubble {
    visibility: hidden;
  }

  :global(.callout--dragged) .point {
    opacity: 0.7;
  }

  .glyph {
    display: flex;
    font-size: 1.0625rem;
  }

  .text {
    display: grid;
  }

  .text .footnote {
    font-size: min(0.9375rem, 5vw);
  }

  .grip {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    margin-top: calc(0.5rem - 16px);
    pointer-events: auto;
    cursor: grab;
  }

  .point {
    width: min(1.125rem, 36px);
    height: min(1.125rem, 36px);
    border: 0.25rem solid var(--point-ring);
    border-radius: 50%;
    background: var(--point);
    box-shadow: 0 0 0 2px var(--point);
  }

  @keyframes appear {
    from {
      opacity: 0;
    }
  }
</style>
