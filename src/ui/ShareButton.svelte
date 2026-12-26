<script lang="ts">
  import Share from '@lucide/svelte/icons/share'
  import { app } from '../app.svelte'
  import { share } from '../share'

  let isRefused = $state(false)

  async function send() {
    const result = await share(app.title, app.address)
    isRefused = !result
    if (result === 'copied') app.notices.tell('링크를 복사했습니다.')
  }
</script>

<button class="button" onclick={send}><Share size="1.1em" />공유</button>
{#if isRefused}
  <label class="address">
    <span class="footnote">이 링크를 복사해 보내세요</span>
    <input readonly value={app.address} onfocus={(event) => event.currentTarget.select()} />
  </label>
{/if}

<style>
  .address {
    grid-column: 1 / -1;
    display: grid;
    gap: 4px;
  }

  input {
    min-height: 44px;
    padding: 0 12px;
    border: 1px solid var(--edge);
    border-radius: var(--radius-field);
    background: none;
  }
</style>
