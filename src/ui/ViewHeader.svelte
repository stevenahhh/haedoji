<script lang="ts">
  import ChevronLeft from '@lucide/svelte/icons/chevron-left'
  import X from '@lucide/svelte/icons/x'
  import { app } from '../app.svelte'

  let { title, detail }: { title: string; detail?: string } = $props()
</script>

<header data-peek>
  <button class="icon-button" aria-label="뒤로" title="뒤로" onclick={() => app.back()}>
    <ChevronLeft size="1.4em" />
  </button>
  <div class="text">
    <h1 class="title" tabindex="-1" data-view-title>{title}</h1>
    {#if detail}<p class="footnote">{detail}</p>{/if}
  </div>
  <button class="icon-button" aria-label="닫고 목록 보기" title="닫고 목록 보기" onclick={() => app.close()}>
    <X size="1.2em" />
  </button>
</header>

<style>
  header {
    display: flex;
    align-items: center;
    gap: 4px;
    min-height: 48px;
    margin-left: -8px;
    padding-right: 40px;
  }

  .text {
    flex: 1;
    min-width: 0;
  }

  /* The answer below is the largest text of this view. */
  .title {
    font-size: 1.328rem;
  }

  p {
    user-select: text;
  }

  /* In line with the button that folds the panel, whatever the size of the text. */
  @media (min-width: 768px) {
    .icon-button {
      align-self: flex-start;
      margin-top: -4px;
    }
  }

  @media (max-width: 767px) {
    header {
      padding: 16px 0 0;
    }
  }
</style>
