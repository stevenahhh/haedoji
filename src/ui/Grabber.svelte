<script lang="ts">
  import type { Stop } from './sheet.svelte'

  let { stop, onclick }: { stop: Stop; onclick: () => void } = $props()

  const NAMES: Record<Stop, string> = { peek: '작은 크기', half: '중간 크기', full: '큰 크기' }
</script>

<button class="grabber" aria-label="정보 창 크기 바꾸기, 지금 {NAMES[stop]}" {onclick}></button>

<style>
  .grabber {
    position: relative;
    z-index: 1;
    display: block;
    width: 100%;
    height: 44px;
    margin-bottom: -14px;
    cursor: grab;
    touch-action: none;
  }

  .grabber::before {
    content: '';
    display: block;
    width: 36px;
    height: 5px;
    margin: -18px auto 0;
    border-radius: var(--radius-control);
    background: var(--edge);
    transition: width 120ms ease-out;
  }

  .grabber:hover::before {
    width: 56px;
    background: var(--text-2);
  }

  .grabber:active::before {
    width: 64px;
    background: var(--text);
  }

  .grabber:focus-visible {
    outline: none;
  }

  .grabber:focus-visible::before {
    outline: 3px solid var(--accent);
    outline-offset: 1px;
  }
</style>
