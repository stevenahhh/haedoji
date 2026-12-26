<script lang="ts">
  import ChevronLeft from '@lucide/svelte/icons/chevron-left'
  import { app } from '../app.svelte'
  import { dayLabel } from '../format'
  import CompareRow from './CompareRow.svelte'

  const back = () => {
    app.view = app.current ? 'place' : 'browse'
  }
</script>

<header>
  <button class="icon-button" aria-label="이전 화면으로 돌아가기" title="뒤로" onclick={back}>
    <ChevronLeft size={24} />
  </button>
  <div>
    <h2>지점 비교</h2>
    <p class="footnote">{dayLabel(app.day)}</p>
  </div>
</header>

{#if app.compared.length}
  <ul>
    {#each app.compared as estimate (estimate)}<CompareRow {estimate} />{/each}
  </ul>
{:else}
  <p class="message">비교할 지점이 없습니다. 지점을 선택하고 비교에 추가를 눌러 주세요.</p>
{/if}

<style>
  header {
    display: flex;
    align-items: center;
    gap: 4px;
    margin: 0 0 8px -10px;
  }

  h2 {
    font-size: 1.375rem;
    line-height: 1.3;
  }
</style>
