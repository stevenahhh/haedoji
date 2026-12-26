<script lang="ts">
  import Check from '@lucide/svelte/icons/check'
  import Cloud from '@lucide/svelte/icons/cloud'
  import CloudOff from '@lucide/svelte/icons/cloud-off'
  import CloudSun from '@lucide/svelte/icons/cloud-sun'
  import Sun from '@lucide/svelte/icons/sun'
  import { app } from '../app.svelte'
  import { focusAfter } from '../focus'
  import type { SkyOutlook } from '../core/verdict'
  import type { Estimate } from '../estimate.svelte'
  import { clock, dayLabel, moment, shortDay } from '../format'
  import Spinner from './Spinner.svelte'
  import { CAUSES } from './words'

  let { estimate }: { estimate: Estimate } = $props()

  const WORDS: Record<SkyOutlook, string> = {
    clear: '구름 적음',
    gaps: '구름 군데군데',
    cloudy: '구름 많음',
    unknown: '예보 없음',
  }
  const ICONS: Record<SkyOutlook, typeof Sun> = { clear: Sun, gaps: CloudSun, cloudy: Cloud, unknown: CloudOff }
  const mornings = $derived(estimate.mornings)
  const known = $derived(mornings !== null && typeof mornings === 'object' ? mornings : null)
  const cause = $derived(typeof mornings === 'string' && mornings !== 'pending' ? mornings : null)
  const isPending = $derived(mornings === 'pending')
  const days = $derived(
    (known?.list ?? [])
      .filter(({ day }) => day >= app.firstDay)
      .map((morning) => ({ ...morning, Sky: ICONS[morning.outlook] })),
  )

  const hasClearer = $derived(days.some(({ outlook }) => outlook === 'clear' || outlook === 'gaps'))

  async function find() {
    if (isPending) return
    await focusAfter(estimate.findClearerDays(app.firstDay), () =>
      document.querySelector<HTMLElement>('[data-days] .row'),
    )
  }
</script>

<section data-days={known ? '' : undefined}>
  {#if !known}
    <button class="button button--prominent" aria-disabled={isPending} onclick={find}>
      {#if isPending}<Spinner />{/if}더 맑은 날 찾기
    </button>
  {/if}
  <div aria-live="polite">
    {#if isPending}
      <p class="message">날짜별 구름 예보를 받고&nbsp;있습니다.</p>
    {:else if known}
      <h2 class="heading">날짜별 구름 예보</h2>
      {#if days.length && !hasClearer}
        <p class="message">{shortDay(days[days.length - 1].day)}까지 더 맑은 날이&nbsp;없습니다. 다른 지점도 살펴보세요.</p>
      {/if}
    {:else if cause}
      <p class="message">날짜별 예보를 받지&nbsp;못했습니다. {CAUSES[cause]}.</p>
    {/if}
  </div>
  {#if known}
    <ul>
      {#each days as { day, clearTime, outlook, Sky } (day)}
        <li>
          <button
            class="row"
            aria-current={day === estimate.day ? 'date' : undefined}
            onclick={() => app.setDay(day)}
          >
            <Sky size="1.2em" class={outlook === 'clear' ? 'tone-sun' : 'tone-quiet'} />
            <span class="day">
              <span class="row__title name">
                {dayLabel(day)}{#if day === estimate.day}<Check size="1.1em" strokeWidth={3} />{/if}
              </span>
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

  .day {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: baseline;
    gap: 0 12px;
  }

  .name {
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }

  /* Room for the check mark, so that no row changes its height when a day is chosen. */
  .row:not([aria-current]) .name {
    padding-right: calc(1.1em + 8px);
  }

  [aria-current='date'] {
    background: var(--fill);
  }
</style>
