<script lang="ts">
  import { prefersReducedMotion } from 'svelte/motion'
  import { fly } from 'svelte/transition'

  const WAYS = ['집에서', '차 안에서', '시간 맞춰', '바닷가에서', '산 위에서', '우리 동네에서', '가족과 함께', '새해 첫날']
  const EACH_MS = 3_000

  let at = $state(0)
  let width = $state<number>()
  const move = $derived({ duration: prefersReducedMotion.current ? 0 : 500, opacity: 0 })

  $effect(() => {
    const timer = setInterval(() => (at = (at + 1) % WAYS.length), EACH_MS)
    return () => clearInterval(timer)
  })
</script>

<h1 class="title" tabindex="-1" data-view-title aria-label="해돋이 보기">
  <span class="ways" aria-hidden="true" style:width={width && `${width}px`}>
    {#key at}
      <span
        {@attach (node) => {
          width = node.getBoundingClientRect().width
        }}
        in:fly={{ y: '100%', ...move }}
        out:fly={{ y: '-100%', ...move }}>{WAYS[at]}</span>
    {/key}
  </span>
  <span aria-hidden="true">해돋이 보기</span>
</h1>

<style>
  h1 {
    display: flex;
    flex-wrap: wrap;
    column-gap: 0.25em;
    padding-right: 40px;
  }

  .ways {
    display: inline-grid;
    justify-items: start;
    overflow: clip;
    white-space: nowrap;
    transition: width 500ms cubic-bezier(0.2, 0.8, 0.2, 1);
  }

  .ways span {
    grid-area: 1 / 1;
    width: max-content;
  }

  @media (prefers-reduced-motion: reduce) {
    .ways {
      transition: none;
    }
  }
</style>
