<script lang="ts">
  import PanelLeftOpen from '@lucide/svelte/icons/panel-left-open'

  let { onclick }: { onclick: () => void } = $props()
</script>

<button class="icon-button glass unfold" aria-label="정보 창 펼치기" title="정보 창 펼치기" {onclick}>
  <PanelLeftOpen size="1.2em" />
</button>

<style>
  .unfold {
    position: absolute;
    z-index: 2;
    top: var(--inset);
    left: calc(var(--inset) + env(safe-area-inset-left));
    width: 46px;
    height: 46px;
  }
</style>
