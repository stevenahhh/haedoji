<script lang="ts">
  import X from '@lucide/svelte/icons/x'
  import { fade } from 'svelte/transition'
  import { app } from '../app.svelte'

  /** On a phone the notice stands above the sheet, so it never hides the answer on the map. */
  let { top, bottom, height = $bindable() }: { top: number; bottom: number | null; height: number } = $props()

  const notice = $derived(app.notices.current)
</script>

<div class="area" role="status" bind:offsetHeight={height} style:top={bottom === null ? `${top}px` : null}
  style:bottom={bottom === null ? null : `${bottom}px`}>
  {#if notice}
    <div class="notice glass" transition:fade={{ duration: 200 }}>
      <p>
        {notice.text}
        {#if app.notices.steps > 1}<span class="footnote">되돌릴&nbsp;수&nbsp;있는 일 {app.notices.steps}개</span>{/if}
      </p>
      <div class="choices">
        {#if notice.action}
          <button class="button" onclick={() => app.notices.act()}>{notice.action.label}</button>
        {/if}
        <button class="icon-button" aria-label="안내 닫기" title="안내 닫기" onclick={() => app.notices.dismiss()}>
          <X size="1.2em" />
        </button>
      </div>
    </div>
  {/if}
</div>

<style>
  .area {
    position: absolute;
    z-index: 4;
    left: var(--free-left);
    right: var(--controls-space);
    display: grid;
    justify-items: center;
    container-type: inline-size;
    pointer-events: none;
  }

  /* Beside the credits button at the lower left. */
  @media (max-width: 767px) {
    .area {
      left: calc(var(--inset) + 54px);
      /* From about 130 percent text the notice grows tall and stays beside the map buttons. */
      right: clamp(var(--inset), (1rem - 20px) * 100, calc(var(--inset) + 52px));
    }
  }

  /* On a short phone the zoom buttons reach down to the notice, and the credits leave for it. */
  @media (max-width: 767px) and (max-height: 740px) {
    .area {
      left: var(--inset);
      right: calc(var(--inset) + 52px);
    }
  }

  /* On a phone the opened credits need this place; the notice comes back when they close. */
  @media (max-width: 767px) {
    :global(body:has(.map .maplibregl-compact-show)) .area {
      visibility: hidden;
    }
  }

  .notice {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 8px;
    max-width: 32rem;
    padding: 8px 8px 8px 16px;
    border-radius: 24px;
    background: var(--panel);
    pointer-events: auto;
  }

  /* On a short phone very large text would leave no room between the date and the sheet. */
  @media (max-width: 767px) and (max-height: 740px) {
    .notice {
      font-size: min(1.0625rem, 6vw);
    }
  }

  /* As soon as the longest word would not fit beside the buttons, they move below the sentence. */
  p {
    flex: 999 1 5.5rem;
    min-width: min-content;
    overflow-wrap: break-word;
  }

  .choices {
    flex: 1 0 auto;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .choices .icon-button {
    margin-left: auto;
  }

  /* With very large text a word may be wider than the notice. */
  @container (max-width: 13rem) {
    p {
      flex-basis: 100%;
      min-width: 0;
      overflow-wrap: anywhere;
    }
  }
</style>
