<!-- Shows only after a second, so a quick answer never flashes a sign of waiting. -->
<script lang="ts">
  import X from '@lucide/svelte/icons/x'

  /** `icon` stays until the spinner shows; `stops` tells that a press ends the waiting. */
  let { icon: Icon, stops = false }: { icon?: typeof X; stops?: boolean } = $props()
</script>

{#if Icon}
  <span class="stack" aria-hidden="true">
    <span class="icon"><Icon size="1.2em" /></span>
    <span class="spinner"></span>
    {#if stops}<span class="stop"><X size="0.7em" strokeWidth={3} /></span>{/if}
  </span>
{:else}
  <span class="spinner" aria-hidden="true"></span>
{/if}

<style>
  .stack {
    display: grid;
    place-items: center;
  }

  .stack > span {
    grid-area: 1 / 1;
  }

  .stack .spinner {
    width: 1.4em;
    height: 1.4em;
  }

  .icon,
  .stop {
    display: flex;
  }

  .icon {
    animation: leave 200ms ease-out 1s forwards;
  }

  .stop {
    opacity: 0;
    animation: show 200ms ease-out 1s forwards;
  }

  @keyframes leave {
    to {
      opacity: 0;
    }
  }

  .spinner {
    flex: none;
    display: inline-block;
    width: 1.1em;
    height: 1.1em;
    border: 0.16em solid var(--ring-ground, var(--fill-pressed));
    border-top-color: var(--ring, var(--text-2));
    border-radius: 50%;
    opacity: 0;
    animation:
      turn 900ms linear 1s infinite,
      show 200ms ease-out 1s forwards;
  }

  @keyframes turn {
    to {
      rotate: 1turn;
    }
  }

  @keyframes show {
    to {
      opacity: 1;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .spinner {
      animation:
        breathe 1.6s ease-in-out 1s infinite alternate,
        show 200ms ease-out 1s forwards;
    }
  }

  @keyframes breathe {
    to {
      border-color: var(--ring, var(--text-2));
    }
  }
</style>
