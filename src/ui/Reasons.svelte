<script lang="ts">
  import ChevronRight from '@lucide/svelte/icons/chevron-right'
  import Cloud from '@lucide/svelte/icons/cloud'
  import Trees from '@lucide/svelte/icons/trees'
  import Waves from '@lucide/svelte/icons/waves'
  import { MODELS } from '../core/forecast'
  import type { TerrainSunrise } from '../core/terrain'
  import { skyOutlook, TESTED } from '../core/verdict'
  import type { Estimate } from '../estimate.svelte'
  import { direction } from '../format'
  import RidgeChart from './RidgeChart.svelte'
  import { SEA, skyReason, terrainCaution, terrainFinding } from './words'

  let { estimate, terrain }: { estimate: Estimate; terrain: TerrainSunrise } = $props()

  const SUMMIT_M = 800
  const HIGH_CLOUD = 50
  const models = $derived(estimate.clouds?.models ?? [])
  const outlook = $derived(skyOutlook(models))
  const caution = $derived(terrainCaution(estimate))
  const isVeiled = $derived(models.some(({ high }) => (high ?? 0) >= HIGH_CLOUD))
  const isAboveClouds = $derived(terrain.ground >= SUMMIT_M && outlook !== 'clear')
  const OUTLOOKS = [
    ['clear', '구름이 적을 때'],
    ['gaps', '군데군데\u00a0있을 때'],
    ['cloudy', '많을 때'],
  ] as const
</script>

<h2 class="heading">이렇게 판단했습니다</h2>
<ul>
  {#if estimate.clouds}
    <li>
      <Cloud size="1.2em" />
      <div>
        <p>{skyReason(estimate, outlook)}</p>
        {#if isVeiled}<p class="footnote">높은 구름도 예보되어 해가 흐리게 보일&nbsp;수&nbsp;있습니다.</p>{/if}
        {#if isAboveClouds}<p class="footnote">높은 산에서는 구름 위로 해가 보이기도 합니다.</p>{/if}
        <details>
          <summary class="footnote"><ChevronRight size="1.1em" />예보 자세히</summary>
          <table class="footnote">
            <thead><tr><th>예보 기관</th><th>낮은 구름</th><th>중간 구름</th></tr></thead>
            <tbody>
              {#each models as { model, low, mid } (model)}
                <tr><th>{MODELS[model]}</th><td>{Math.round(low)}%</td><td>{Math.round(mid)}%</td></tr>
              {/each}
            </tbody>
          </table>
          <p class="footnote">
            정동진과 성산의 겨울 아침에 몇 시간 전 예보로 시험한 결과입니다. 며칠 전 예보는 이보다 덜&nbsp;맞습니다.
          </p>
          <ul class="tested footnote">
            {#each OUTLOOKS as [key, label] (key)}
              <li>{label} {TESTED[key].mornings}번 중 {TESTED[key].sunny}번 해가 보였습니다.</li>
            {/each}
          </ul>
        </details>
      </div>
    </li>
  {/if}
  {#if estimate.seaHorizon}
    <li>
      <Waves size="1.2em" />
      <div>
        <p>{SEA[estimate.seaHorizon]}</p>
        <p class="footnote">먼바다 구름 예보로 짐작한 내용입니다.</p>
      </div>
    </li>
  {/if}
  <li>
    <Trees size="1.2em" />
    <div>
      <p>현장에서 {direction(terrain.azimuth)}이 트여&nbsp;있는지 확인하세요</p>
      <p class="footnote">{caution ?? '건물과 나무가 해를 막을\u00a0수\u00a0있습니다.'}</p>
    </div>
  </li>
</ul>

<h2 class="heading">{terrainFinding(estimate)}</h2>
<RidgeChart {estimate} {terrain} />

<style>
  ul {
    display: grid;
    gap: 16px;
  }

  li {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 12px;
  }

  li > :global(svg) {
    margin-top: 0.15em;
    color: var(--text-2);
  }

  summary {
    display: flex;
    align-items: center;
    min-height: 44px;
    gap: 4px;
    width: fit-content;
    margin-left: -8px;
    padding: 0 12px 0 8px;
    border-radius: var(--radius-control);
    font-weight: 600;
    cursor: pointer;
  }

  summary:hover {
    background: var(--fill-hover);
  }

  summary:active {
    background: var(--fill-pressed);
  }

  summary :global(svg) {
    transition: rotate 120ms ease-out;
  }

  details[open] summary :global(svg) {
    rotate: 90deg;
  }

  table {
    width: 100%;
    margin-bottom: 12px;
    border-collapse: collapse;
  }

  th {
    text-align: left;
    font-weight: 400;
  }

  thead th {
    padding-bottom: 4px;
    font-weight: 600;
  }

  td,
  thead th:not(:first-child) {
    text-align: right;
  }

  tbody tr {
    border-top: 1px solid var(--separator);
  }

  .tested {
    gap: 4px;
    margin-top: 8px;
  }

  .tested li {
    display: block;
  }
</style>
