<script lang="ts">
  import Bookmark from '@lucide/svelte/icons/bookmark'
  import ChevronLeft from '@lucide/svelte/icons/chevron-left'
  import Cloud from '@lucide/svelte/icons/cloud'
  import Mountain from '@lucide/svelte/icons/mountain'
  import Sunrise from '@lucide/svelte/icons/sunrise'
  import Trees from '@lucide/svelte/icons/trees'
  import Waves from '@lucide/svelte/icons/waves'
  import {
    app,
    earlierNearby,
    MAX_COMPARED,
    type Estimate,
    type Suggestion,
  } from '../app.svelte'
  import { MODELS } from '../core/forecast'
  import { isEarlyForecast, modelsDisagree, skyOutlook } from '../core/verdict'
  import { clock, dayLabel, direction, minutesBetween } from '../format'
  import RidgeChart from './RidgeChart.svelte'
  import { describe, SEA, SKY, sunriseTime, terrainReason } from './words'

  let { estimate }: { estimate: Estimate } = $props()

  const place = $derived(estimate.place)
  const terrain = $derived(estimate.terrain)
  const answer = $derived(describe(estimate))
  const time = $derived(sunriseTime(estimate))
  const reason = $derived(terrainReason(estimate))
  const saved = $derived(app.isSaved(place))
  const compared = $derived(app.isCompared(place))
  const full = $derived(!compared && app.compared.length >= MAX_COMPARED)
  const SUMMIT_M = 800
  const skyNotes = $derived.by(() => {
    const models = estimate.clouds?.models
    if (!models) return []
    const higher = models.some(({ high }) => (high ?? 0) >= 50)
    const summit = (terrain?.ground ?? 0) >= SUMMIT_M && skyOutlook(models) !== 'clear'
    return [
      isEarlyForecast(estimate.day, Date.now()) &&
        '이틀 넘게 남은 예보라 크게 바뀔 수 있습니다. 전날 다시 확인하세요.',
      modelsDisagree(models) && '예보 기관마다 전망이 크게 다릅니다.',
      higher && '높은 구름도 예보되어 해가 흐리게 보일 수 있습니다.',
      summit && '높은 산에서는 구름 위로 해가 보이기도 합니다.',
    ].filter((note) => note !== false)
  })

  let search = $state.raw<{
    owner: Estimate
    found: Suggestion[] | null
    failed: boolean
  } | null>(null)
  const nearby = $derived(search?.owner === estimate ? search : null)

  async function findNearby() {
    const owner = estimate
    search = { owner, found: null, failed: false }
    try {
      const found = await earlierNearby(owner)
      if (search?.owner === owner) search = { owner, found, failed: false }
    } catch {
      if (search?.owner === owner) search = { owner, found: null, failed: true }
    }
  }
</script>

<header class="bar">
  <button class="icon-button" aria-label="목록으로 돌아가기" title="목록" onclick={() => app.close()}>
    <ChevronLeft size={24} />
  </button>
  <div class="bar__title">
    <h2>{place.name}</h2>
    <p class="footnote">{dayLabel(estimate.day)}</p>
  </div>
</header>

<div class="answer" aria-live="polite">
  <div class="answer__icon"><answer.icon size={36} strokeWidth={1.75} /></div>
  <p class="answer__text">{answer.text}</p>
</div>

{#if place.approximate}
  <p class="footnote">
    이 명소의 대략적인 위치로 계산했습니다. 서 있을 자리를 지도에서 선택하면 더 정확합니다.
  </p>
{/if}

{#if estimate.failure}
  <button class="button" onclick={() => estimate.load()}>다시 시도</button>
{/if}

{#if terrain}
  <dl class="facts">
    <div>
      <dt>이 지점에서 해가 보이는 시각</dt>
      <dd>{time ? `약 ${time}` : '3시간 안에 보이지 않음'}</dd>
    </div>
    <div>
      <dt>해가 보이는 방향</dt>
      <dd>{direction(terrain.azimuth)} {Math.round(terrain.azimuth)}°</dd>
    </div>
    <div>
      <dt>평지 기준 일출 시각</dt>
      <dd>{clock(terrain.tableTime)}</dd>
    </div>
  </dl>

  <div class="actions">
    <button
      class={['button', !saved && 'button--prominent']}
      aria-pressed={saved}
      onclick={() => app.toggleSaved(place)}
    >
      <Bookmark size={18} fill={saved ? 'currentColor' : 'none'} />
      {saved ? '저장됨' : '저장'}
    </button>
    <button
      class="button"
      aria-pressed={compared}
      disabled={full}
      onclick={() => app.toggleCompared(estimate)}
    >
      {compared ? '비교에서 빼기' : '비교에 추가'}
    </button>
  </div>
  {#if app.compared.length}
    <button class="link" onclick={() => (app.view = 'compare')}>
      비교 목록 보기 {app.compared.length}/{MAX_COMPARED}
    </button>
  {/if}

  <h3 class="heading">이렇게 판단했습니다</h3>
  <ul class="reasons">
    {#if reason}
      <li>
        <Mountain size={20} />
        <div>
          <p>{reason.text}</p>
          {#if reason.caution}<p class="footnote">{reason.caution}</p>{/if}
        </div>
      </li>
    {/if}
    {#if estimate.clouds}
      <li>
        <Cloud size={20} />
        <div>
          <p>{SKY[skyOutlook(estimate.clouds.models)]}</p>
          <p class="footnote">
            낮은 구름 {estimate.clouds.models
              .map(({ model, low }) => `${MODELS[model]} ${Math.round(low)}%`)
              .join(', ')}
          </p>
          {#each skyNotes as note (note)}<p class="footnote">{note}</p>{/each}
        </div>
      </li>
    {/if}
    {#if estimate.seaHorizon}
      <li>
        <Waves size={20} />
        <div>
          <p>{SEA[estimate.seaHorizon]}</p>
          <p class="footnote">
            먼바다의 구름 예보로 짐작한 내용이며 눈으로 본 기록과는 비교하지 못했습니다. 연무가 끼면 수평선보다
            조금 위에서 보이기 시작합니다.
          </p>
        </div>
      </li>
    {/if}
    <li>
      <Trees size={20} />
      <div>
        <p>건물과 나무는 반영하지 않았습니다</p>
        <p class="footnote">현장에서 {direction(terrain.azimuth)}이 트여 있는지 확인하세요.</p>
      </div>
    </li>
  </ul>

  <h3 class="heading">해 뜨는 쪽 지형</h3>
  <RidgeChart {terrain} />

  <h3 class="heading">근처에서 해가 더 일찍 보이는 명소</h3>
  <div aria-live="polite">
    {#if !nearby}
      <button class="button" onclick={findNearby}>근처 명소 찾기</button>
    {:else if nearby.failed}
      <p class="message">근처 지형을 불러오지 못했습니다.</p>
      <button class="button" onclick={findNearby}>다시 시도</button>
    {:else if !nearby.found}
      <p class="message">50km 안의 명소를 계산하고 있습니다</p>
    {:else if nearby.found.length}
      <ul>
        {#each nearby.found as { place: spot, clearTime } (spot.name + spot.lat)}
          <li>
            <button class="row" onclick={() => app.choose(spot)}>
              <Sunrise size={20} />
              <span class="row__text">
                <span class="row__title">{spot.name}</span>
                <span class="footnote">
                  약 {clock(clearTime)}{terrain.clearTime
                    ? `, ${minutesBetween(clearTime, terrain.clearTime)}분 일찍`
                    : ''}
                </span>
              </span>
            </button>
          </li>
        {/each}
      </ul>
      <p class="footnote">지형만 비교했습니다. 가까운 곳끼리는 구름 예보가 거의 같습니다.</p>
    {:else}
      <p class="message">50km 안에는 해가 더 일찍 보이는 명소가 없습니다.</p>
    {/if}
  </div>
{/if}

<footer class="footnote sources">
  <p>
    시각은 계산값이며 대기 상태에 따라 실제와 1분 이상 다를 수 있습니다.
    {#if estimate.clouds}{clock(estimate.clouds.readAt)}에 읽은 예보입니다.{/if}
  </p>
  <p>
    구름 예보 <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>
    (CC BY 4.0), 표고
    <a href="https://mapterhorn.com/attribution" target="_blank" rel="noreferrer">Mapterhorn</a>
  </p>
</footer>

<style>
  .bar {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-left: -10px;
  }

  .bar__title {
    min-width: 0;
  }

  h2 {
    font-size: 1.375rem;
    line-height: 1.3;
  }

  .answer {
    display: grid;
    gap: 8px;
    margin: 16px 0;
  }

  .answer__icon {
    height: 36px;
    color: var(--sun);
  }

  .answer__text {
    font-size: 1.75rem;
    font-weight: 700;
    line-height: 1.25;
    text-wrap: balance;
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
    font-variant-numeric: tabular-nums;
  }

  .actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    margin-top: 16px;
  }

  .reasons {
    display: grid;
    gap: 16px;
  }

  .reasons li {
    display: grid;
    grid-template-columns: 20px minmax(0, 1fr);
    gap: 12px;
  }

  .reasons :global(svg) {
    margin-top: 3px;
    color: var(--text-2);
  }

  .sources {
    display: grid;
    gap: 4px;
    margin-top: 32px;
  }
</style>
