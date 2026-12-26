<script lang="ts">
  import X from '@lucide/svelte/icons/x'
  import { fade } from 'svelte/transition'
  import { app } from '../app.svelte'

  /** On a phone the notice stands above the sheet, so it never hides the answer on the map. */
  let { top, bottom }: { top: number; bottom: number | null } = $props()

  const notice = $derived(app.notices.current)
</script>

<div class="area" role="status" style:top={bottom === null ? `${top}px` : null}
  style:bottom={bottom === null ? null : `${bottom}px`}>
  {#if notice}
    <div class={['notice glass', notice.action && 'notice--action']} transition:fade={{ duration: 200 }}>
      <p>
        {notice.text}
        {#if app.notices.steps > 1}<span class="footnote">되돌릴&nbsp;수&nbsp;있는 일 {app.notices.steps}개</span>{/if}
      </p>
      {#if notice.action}
        <button class="button" onclick={() => app.notices.act()}>{notice.action.label}</button>
      {/if}
      <button class="icon-button" aria-label="안내 닫기" title="안내 닫기" onclick={() => app.notices.dismiss()}>
        <X size="1.2em" />
      </button>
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
      right: var(--inset);
    }
  }

  /* On a short phone the zoom buttons reach down to the notice, and the credits leave for it. */
  @media (max-width: 767px) and (max-height: 740px) {
    .area {
      left: var(--inset);
      right: calc(var(--inset) + 52px);
    }
  }

  .notice {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 4px 8px;
    max-width: 32rem;
    padding: 8px 8px 8px 16px;
    border-radius: 24px;
    background: var(--panel);
    pointer-events: auto;
  }

  .notice--action {
    grid-template-columns: minmax(0, 1fr) auto auto;
  }

  /* A small phone or very large text needs the whole width for the sentence. */
  @container (max-width: 13rem) {
    .notice p {
      grid-column: 1 / -1;
    }

    .notice > .icon-button {
      grid-column: 2;
    }
  }

  /* A small phone or large text: the button moves below the sentence. */
  @container (max-width: 17rem) {
    .notice--action {
      grid-template-columns: minmax(0, 1fr) auto;
    }

    .notice--action .button {
      grid-row: 2;
      justify-self: start;
    }
  }
</style>
