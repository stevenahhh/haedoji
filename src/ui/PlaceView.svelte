<script lang="ts">
  import RefreshCw from '@lucide/svelte/icons/refresh-cw'
  import { tick } from 'svelte'
  import type { Estimate } from '../estimate.svelte'
  import { focusAfter } from '../focus'
  import { clock, direction } from '../format'
  import { knownSpot } from '../places'
  import Nearby from './Nearby.svelte'
  import RidgeChart from './RidgeChart.svelte'
  import ShareButton from './ShareButton.svelte'
  import Spinner from './Spinner.svelte'
  import { describe, forecastLineOf, leadFor, sunriseTime } from './words'

  let { estimate }: { estimate: Estimate } = $props()

  const place = $derived(estimate.place)
  const terrain = $derived(estimate.terrain)
  const answer = $derived(describe(estimate))
  const time = $derived(sunriseTime(estimate))
  const forecastLine = $derived(forecastLineOf(estimate))
  let height = $state(0)
  let settledHeight = $state(0)

  /** Another day starts empty, so the old height keeps the place where someone was reading. */
  $effect(() => {
    if (estimate.headline !== 'pending') settledHeight = height
  })

  const hasFailed = $derived(estimate.headline === 'failed')
  const visibleTime = $derived.by(() => {
    if (!terrain) return '계산 중'
    return time ? `약 ${time}` : '3시간 안에 보이지\u00a0않습니다'
  })

  async function retry() {
    const asked = estimate
    if (asked.retrying) return
    await focusAfter(asked.retry(), () =>
      asked === estimate && !asked.failure ? document.querySelector<HTMLElement>('[data-view-title]') : null,
    )
  }

  async function findNearby() {
    void estimate.findNearby()
    await tick()
    document.querySelector<HTMLElement>('[data-progress]')?.focus()
  }
</script>

<div style:min-height={estimate.headline === 'pending' ? `${settledHeight}px` : null}>
  <div bind:clientHeight={height}>
    <div class="answer" data-peek>
      <div class="answer__line" aria-live="polite">
        <span class={['answer__icon', `tone-${answer.tone}`]}><answer.icon size="1.1em" strokeWidth={2} /></span>
        <p class="answer__text">
          <span class="visually-hidden">{place.name},</span>
          {answer.text}
          {#if time && estimate.headline !== 'pending'}<span class="visually-hidden">, 약 {time}</span>{/if}
        </p>
      </div>
      <p>{leadFor(estimate)}</p>
    </div>

    <div class="notes footnote">
      {#if place.approximate}<p>대략적인 위치입니다. 정확한 자리를 지도에서 누르세요.</p>{/if}
      {#if knownSpot(place)?.nameOnly}<p>이름으로 해돋이 명소라 짐작한 곳입니다.</p>{/if}
      {#if forecastLine}
        <div class="reading">
          <p>{forecastLine}</p>
          {#if !hasFailed}
            <button
              class="icon-button"
              aria-label="구름 예보 새로 받기"
              title="구름 예보 새로 받기"
              aria-busy={estimate.loading}
              onclick={() => estimate.load()}
            >
              {#if estimate.loading}<Spinner icon={RefreshCw} />{:else}<RefreshCw size="1.2em" />{/if}
            </button>
          {/if}
        </div>
      {/if}
    </div>

    <div class="actions">
      {#if hasFailed || estimate.retrying}
        <button class="button button--prominent" aria-disabled={estimate.retrying} onclick={retry}>
          {#if estimate.retrying}<Spinner />{/if}다시 시도
        </button>
      {/if}
      {#if terrain && !estimate.nearby}
        <button class={['button', !hasFailed && 'button--prominent']} data-find onclick={findNearby}>가까운 명소 찾기</button>
      {/if}
      {#if !place.located}<ShareButton />{/if}
    </div>
    {#if estimate.nearby}<Nearby {estimate} nearby={estimate.nearby} />{/if}

    {#if terrain}<div class="chart"><RidgeChart {estimate} {terrain} /></div>{/if}

    {#if terrain || !hasFailed}
      <dl class="facts">
        <div>
          <dt>해가 보이는 시각</dt>
          <dd>{visibleTime}</dd>
        </div>
        <div>
          <dt>{terrain && !time ? '해가 뜨는 방향' : '해가 보이는 방향'}</dt>
          <dd>{terrain ? `${direction(terrain.azimuth)} ${Math.round(terrain.azimuth)}°` : '계산 중'}</dd>
        </div>
        <div>
          <dt>산이 없을 때의 일출 시각</dt>
          <dd>{terrain ? clock(terrain.tableTime) : '계산 중'}</dd>
        </div>
      </dl>
    {/if}

    <footer class="footnote">
      <p>계산한 시각이며 건물과 나무는 넣지&nbsp;않았습니다. 구름 예보를 받을 때 약 1km 단위의 위치를 보냅니다.</p>
      <p class="sources">
        <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo (CC BY 4.0)</a>
        <a href="https://mapterhorn.com/attribution" target="_blank" rel="noreferrer">Mapterhorn</a>
      </p>
    </footer>
  </div>
</div>

<style>
  .answer {
    display: grid;
    gap: 6px;
  }

  .answer__line {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 10px;
    font-size: min(1.5rem, 11cqi);
    font-weight: 700;
    line-height: 1.3;
  }

  .answer__icon {
    padding-top: 0.1em;
  }

  .answer__text {
    text-wrap: balance;
    user-select: text;
  }

  .notes {
    margin-top: 4px;
  }

  .reading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    min-height: 44px;
  }

  .actions {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(8.5rem, 1fr));
    gap: 8px;
    margin-top: 12px;
  }

  .actions :global(.button) {
    padding-inline: 12px;
    white-space: nowrap;
  }

  .chart {
    margin-top: 24px;
  }

  .facts {
    margin-top: 12px;
  }

  .facts > div {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0 16px;
    padding: 8px 0;
    border-bottom: 1px solid var(--separator);
  }

  .facts dt {
    color: var(--text-2);
  }

  .facts dd {
    font-weight: 600;
    user-select: text;
  }

  footer {
    margin-top: 24px;
  }

  .sources {
    display: flex;
    flex-wrap: wrap;
    gap: 0 20px;
  }

  .sources a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
  }
</style>
