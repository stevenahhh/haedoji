<script lang="ts">
  import { tick } from 'svelte'
  import { app } from '../app.svelte'
  import type { SkyOutlook } from '../core/verdict'
  import type { Estimate } from '../estimate.svelte'
  import { clock, dayLabel, moment } from '../format'
  import Spinner from './Spinner.svelte'
  import { CAUSES } from './words'

  let { estimate }: { estimate: Estimate } = $props()

  const WORDS: Record<SkyOutlook, string> = {
    clear: '구름 적음',
    gaps: '구름 군데군데',
    cloudy: '구름 많음',
    unknown: '예보 없음',
  }
  const mornings = $derived(estimate.mornings)
  const known = $derived(mornings !== null && typeof mornings === 'object' ? mornings : null)
  const cause = $derived(typeof mornings === 'string' && mornings !== 'pending' ? mornings : null)
  const isPending = $derived(mornings === 'pending')
  const days = $derived(known?.list.filter(({ day }) => day >= app.firstDay) ?? [])
  async function find() {
    if (isPending) return
    await estimate.findClearerDays(app.firstDay)
    await tick()
    document.querySelector<HTMLElement>('[data-days] .row')?.focus()
  }
</script>

<section data-days={known ? '' : undefined}>
  {#if !known}
    <button class="button button--prominent" aria-disabled={isPending} onclick={find}>
      {#if isPending}<Spinner />{/if}더 맑은 날 찾기
    </button>
  {/if}
  <div aria-live="polite">
    {#if known}
      <h2 class="heading">날짜별 구름 예보</h2>
    {:else if cause}
      <p class="message">날짜별 예보를 받지 못했습니다. {CAUSES[cause]}.</p>
    {/if}
  </div>
  {#if known}
    <ul>
      {#each days as { day, clearTime, outlook } (day)}
        <li>
          <button
            class="row"
            aria-current={day === estimate.day ? 'date' : undefined}
            onclick={() => app.setDay(day)}
          >
            <span class={['mark', outlook === 'clear' && 'mark--clear']} aria-hidden="true"></span>
            <span class="day">
              <span class="row__title">{dayLabel(day)}</span>
              <span class="footnote">{WORDS[outlook]}, 약 {clock(clearTime)}</span>
            </span>
          </button>
        </li>
      {/each}
    </ul>
    <p class="footnote">{moment(known.readAt)} 예보입니다. 먼 날짜일수록 바뀌기 쉽습니다.</p>
  {/if}
</section>

<style>
  section {
    margin-top: 12px;
  }

  .button {
    width: 100%;
  }

  .mark {
    width: 12px;
    height: 12px;
    border: 2px solid var(--edge);
    border-radius: 50%;
  }

  .mark--clear {
    border-color: var(--sun);
    background: var(--sun);
  }

  .day {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: baseline;
    gap: 0 12px;
  }

  [aria-current='date'] {
    background: var(--fill);
  }
</style>
