<script lang="ts">
  import type { PaddingOptions } from 'maplibre-gl'
  import type { MapPointer } from './pointer.svelte'

  let {
    pointer,
    padding,
    showCenter,
    hasFocus,
  }: {
    pointer: MapPointer | null
    padding: PaddingOptions
    showCenter: boolean
    hasFocus: boolean
  } = $props()

  const middle = (before = 0, after = 0) => `calc((100% + ${before - after}px) / 2)`
</script>

{#if showCenter}
  <span
    class={['center-mark', hasFocus && 'center-mark--focus']}
    style:left={middle(padding.left, padding.right)}
    style:top={middle(padding.top, padding.bottom)}
  ></span>
{/if}
{#if pointer?.pressed}
  <span class="pressed" style:left="{pointer.pressed.x}px" style:top="{pointer.pressed.y}px"></span>
{/if}
{#if pointer?.hovered}
  <span class="hovered" style:left="{pointer.hovered.x}px" style:top="{pointer.hovered.y}px">
    {pointer.hovered.name}
  </span>
{/if}

<style>
  span {
    position: absolute;
    z-index: 0;
    translate: -50% -50%;
    pointer-events: none;
  }

  .center-mark {
    width: min(1.375rem, 40px);
    height: min(1.375rem, 40px);
    background:
      linear-gradient(var(--text), var(--text)) center / 2px 100% no-repeat,
      linear-gradient(var(--text), var(--text)) center / 100% 2px no-repeat;
    filter: drop-shadow(0 0 1px var(--map-halo)) drop-shadow(0 0 1px var(--map-halo));
  }

  /* Whoever is about to use the center sees it even there. */
  :global(.center-mark--covered:not(.center-mark--focus)) {
    opacity: 0;
  }

  :global(.controls:has(.center:is(:hover, :focus-visible)) ~ .center-mark--covered) {
    opacity: 1;
  }

  .center-mark--focus {
    width: 40px;
    height: 40px;
  }

  .pressed {
    width: min(1.375rem, 40px);
    height: min(1.375rem, 40px);
    border: 0.25rem solid var(--point-ring);
    border-radius: 50%;
    background: var(--point);
    box-shadow: 0 0 0 2px var(--point);
  }

  .hovered {
    translate: -50% calc(-100% - 18px);
    padding: 4px 12px;
    border: 1px solid var(--edge);
    border-radius: var(--radius-control);
    background: var(--glass-solid);
    font-size: 0.9375rem;
    white-space: nowrap;
  }
</style>
