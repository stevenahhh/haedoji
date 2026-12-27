<script lang="ts">
  let { bottom, hidden }: { bottom: number; hidden: boolean } = $props()
</script>

{#if !hidden}
  <p class="maker glass" data-cover lang="en" style:bottom="{bottom}px">Made by Sun-gwang Ahn</p>
{/if}

<style>
  p {
    position: absolute;
    z-index: 0;
    right: calc(var(--inset) + env(safe-area-inset-right));
    padding: 4px 12px;
    border-radius: var(--radius-control);
    font-size: 0.75rem;
    font-weight: 600;
    white-space: nowrap;
    color: var(--text-2);
    pointer-events: none;
  }
</style>
