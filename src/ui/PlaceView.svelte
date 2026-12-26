<script lang="ts">
  import Bookmark from '@lucide/svelte/icons/bookmark'
  import Check from '@lucide/svelte/icons/check'
  import GitCompareArrows from '@lucide/svelte/icons/git-compare-arrows'
  import RefreshCw from '@lucide/svelte/icons/refresh-cw'
  import { app } from '../app.svelte'
  import type { Estimate } from '../estimate.svelte'
  import { focusAfter } from '../focus'
  import { knownSpot } from '../places'
  import { clock, direction } from '../format'
  import ClearerDays from './ClearerDays.svelte'
  import Nearby from './Nearby.svelte'
  import Reasons from './Reasons.svelte'
  import ShareButton from './ShareButton.svelte'
  import Spinner from './Spinner.svelte'
  import { describe, forecastLineOf, leadFor, sunriseTime } from './words'

  let { estimate }: { estimate: Estimate } = $props()

  const place = $derived(estimate.place)
  const terrain = $derived(estimate.terrain)
  const answer = $derived(describe(estimate))
  const time = $derived(sunriseTime(estimate))
  const forecastLine = $derived(forecastLineOf(estimate))
  const saved = $derived(app.saved.has(place))
  const compared = $derived(app.comparison.has(place))
  const full = $derived(app.comparison.isFull && !compared)
  const isBehindTerrain = $derived(estimate.headline === 'late' || estimate.headline === 'blocked')
  const isCloudy = $derived(estimate.headline === 'cloudy')
  let height = $state(0)
  let settledHeight = $state(0)

  /** Another day starts empty, so the old height keeps the place where someone was reading. */
  $effect(() => {
    if (estimate.headline !== 'pending') settledHeight = height
  })

  const hasFailed = $derived(estimate.headline === 'failed')
  const hasDays = $derived(estimate.mornings !== null && typeof estimate.mornings === 'object')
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
</script>

<div style:min-height={estimate.headline === 'pending' ? `${settledHeight}px` : null}>
  <div bind:clientHeight={height}>
    <div class="answer">
      <div class="answer__line" aria-live="polite">
        <span class={['answer__icon', `tone-${answer.tone}`]}><answer.icon size="1.1em" strokeWidth={2} /></span>
        <p class="answer__text">
          <span class="visually-hidden">{place.name},</span>
          {answer.text}
          {#if time && estimate.headline !== 'pending'}<span class="visually-hidden">, 약 {time}</span>{/if}
        </p>
      </div>

      <div class="notes">
        <p class="lead">{leadFor(estimate)}</p>
        {#if place.approximate}
          <p class="footnote">대략적인 위치입니다. 서&nbsp;있을 자리를 지도에서 누르세요.</p>
        {/if}
        {#if knownSpot(place)?.nameOnly}
          <p class="footnote">이름에서 해돋이 명소로 짐작한 지점입니다. 실제로 해돋이를 보러 간다는 자료는 찾지&nbsp;못했습니다.</p>
        {/if}
        <p class="footnote">건물과 나무는 계산에 넣지&nbsp;않았습니다.</p>
        {#if forecastLine}
          <div class="reading footnote">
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
    </div>

    <div class="actions">
      <button
        class={['button', !hasFailed && !isBehindTerrain && !isCloudy && !saved && 'button--prominent']}
        aria-pressed={saved}
        onclick={() => app.saved.toggle(place)}
      >
        <Bookmark size="1.1em" fill={saved ? 'currentColor' : 'none'} />저장
      </button>
      <button
        class="button"
        aria-pressed={compared}
        aria-disabled={full}
        aria-describedby={full ? 'compare-full' : undefined}
        onclick={() => app.comparison.toggle(place)}
      >
        {#if compared}<Check size="1.1em" strokeWidth={3} />{:else}<GitCompareArrows size="1.1em" />{/if}비교
      </button>
      {#if !place.located}<ShareButton />{/if}
    </div>
    {#if full}
      <p class="full footnote" id="compare-full">
        네 곳까지 비교합니다.
        <button class="link" onclick={() => app.show('compare')}>비교 목록 보기</button>
      </p>
    {/if}

    {#if hasFailed || estimate.retrying}
      <button
        class="button button--prominent button--wide"
        aria-disabled={estimate.retrying}
        onclick={retry}
      >
        {#if estimate.retrying}<Spinner />{/if}다시 시도
      </button>
    {/if}
    {#if isBehindTerrain}<Nearby {estimate} prominent />{/if}
    {#if isCloudy && !hasDays}<ClearerDays {estimate} />{/if}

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
    {#if hasDays}<ClearerDays {estimate} />{/if}

    {#if terrain}
      <Reasons {estimate} {terrain} />
      {#if !isBehindTerrain}<Nearby {estimate} />{/if}
    {/if}

    <footer class="footnote">
      <p>시각은 계산값이라 공기 상태에 따라 실제와 몇&nbsp;분&nbsp;다를&nbsp;수&nbsp;있습니다.</p>
      <p>
        구름 예보를 받으려고 이 지점의 위치를 약 1km 단위로 Open-&NoBreak;Meteo에&nbsp;보냅니다. 지형 자료는
        Mapterhorn에서&nbsp;받습니다.
      </p>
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
    gap: 10px;
    margin-bottom: 12px;
  }

  .answer__line {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 10px;
    min-height: 2.5em;
    font-size: min(1.66rem, 12cqi);
    font-weight: 700;
    line-height: 1.25;
  }

  .answer__icon {
    padding-top: 0.08em;
  }

  .answer__text {
    text-wrap: balance;
    user-select: text;
  }

  .notes {
    display: grid;
    gap: 4px;
  }

  .reading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    min-height: 44px;
  }

  .lead {
    min-height: 3em;
  }

  .button--wide {
    width: 100%;
    margin-top: 12px;
  }

  .actions {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(5.4rem, 1fr));
    gap: 8px;
  }

  .actions :global(.button) {
    padding-inline: 8px;
    white-space: nowrap;
  }

  .full {
    margin-top: 8px;
  }

  .facts {
    margin-top: 12px;
  }

  .facts > div {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0 16px;
    padding: 10px 0;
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
    display: grid;
    gap: 8px;
    margin-top: 32px;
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
