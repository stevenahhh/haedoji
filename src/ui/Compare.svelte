<script lang="ts">
  import { untrack } from 'svelte'
  import X from '@lucide/svelte/icons/x'
  import { app } from '../app.svelte'
  import { focusRowNear } from '../focus'
  import { bestFirst, isBest } from '../compare'
  import type { Estimate } from '../estimate.svelte'
  import { direction } from '../format'
  import { fullName, ownDetail, spotKey } from '../places'
  import Outlook from './Outlook.svelte'
  import RetryAll from './RetryAll.svelte'
  import ShareButton from './ShareButton.svelte'
  import { earlyNote, oldestReading, sunriseTime } from './words'

  /** The rows reach this far beyond the text on both sides. */
  const EDGE_PX = 8
  const SMALLEST_REM = 19
  let table = $state<HTMLElement>()
  let isStacked = $state(false)

  /** Tries the columns each time, so that the layout never depends on what was shown before. */
  function fit() {
    const box = table?.parentElement
    if (!table || !box) return
    table.classList.remove('stacked')
    const isTooWide = table.offsetWidth > box.clientWidth + 2 * EDGE_PX + 1
    table.classList.toggle('stacked', isStacked)
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
    isStacked = isTooWide || box.clientWidth < SMALLEST_REM * rem
  }

  $effect(() => {
    const box = table?.parentElement
    if (!table || !box) return
    const observer = new ResizeObserver(fit)
    observer.observe(box)
    observer.observe(table)
    return () => observer.disconnect()
  })

  const order = $derived(bestFirst(app.compared))

  $effect(() => {
    void order.map(({ place }) => place.name)
    untrack(fit)
  })

  const reading = $derived(oldestReading(order))
  const note = $derived(
    [app.comparison.isBorrowed && '공유받은 목록입니다.', earlyNote(order)].filter(Boolean).join(' '),
  )
  const located = $derived(order.filter(({ place }) => place.located))
  function timeOf(estimate: Estimate): string {
    const time = sunriseTime(estimate)
    if (time) return `약 ${time}`
    return estimate.terrain ? '없음' : ''
  }

  const azimuthOf = ({ terrain }: Estimate) =>
    terrain ? `${direction(terrain.azimuth).replace('쪽', '')} ${Math.round(terrain.azimuth)}°` : ''

  function remove({ place }: Estimate, at: number) {
    app.comparison.toggle(place)
    void focusRowNear(table, '.open', at)
  }
</script>

{#if app.comparison.isBorrowed}
  <div class="choices">
    <button class="button" onclick={() => app.comparison.showOwn(() => app.show('compare'))}>내 목록 보기</button>
    <button class="button" onclick={() => app.comparison.adopt()}>내 목록으로 바꾸기</button>
  </div>
{/if}
{#if order.length}
  <div data-fit>
    <RetryAll estimates={order} done="{order.length}곳을 비교했습니다. 맨 앞은 {fullName(order[0].place)}입니다." />
    {#if note}<p class="footnote early">{note}</p>{/if}
    <table bind:this={table} class={isStacked ? 'stacked' : undefined}>
      <thead>
        <tr><th>지점</th><th>시각</th><th>방향</th><th><span class="visually-hidden">비교 취소</span></th></tr>
      </thead>
      <tbody>
        {#each order as estimate, i (spotKey(estimate.place))}
          <tr>
            <th scope="row">
              <button
                class="open"
                data-row={spotKey(estimate.place)}
                onclick={() => app.choose(estimate.place, spotKey(estimate.place))}
              >
                <span class="name">
                  {estimate.place.name}
                  {#if i === 0 && isBest(order)}<span class="best">가장 좋음</span>{/if}
                </span>
                <Outlook {estimate} known={['early']} />
              </button>
              {#if ownDetail(estimate.place)}<p class="own footnote">{ownDetail(estimate.place)}</p>{/if}
            </th>
            <td class="time">{timeOf(estimate)}</td>
            <td class="direction">{azimuthOf(estimate)}</td>
            <td class="remove">
              <button
                class="icon-button"
                aria-label="{fullName(estimate.place)} 비교 취소"
                title="비교 취소"
                onclick={() => remove(estimate, i)}
              >
                <X size="1.1em" />
              </button>
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  {#if reading}
    <p class="footnote note">
      {#if order.length > 1}볼 가능성이 큰 지점부터 보여 줍니다. 비슷하면 예보가 엇갈리지 않는 지점, 해가 일찍 보이는 지점 순입니다.{:else}지점을 더 고르고 비교를 누르면 네 곳까지 나란히 볼&nbsp;수&nbsp;있습니다.{/if}
      {reading}
    </p>
  {/if}
  {#if located.length < order.length}<ShareButton />{/if}
  {#if located.length}<p class="footnote">현재 위치로 고른 지점은 공유 링크에 넣지&nbsp;않습니다.</p>{/if}
{:else}
  <p class="message">아직 비교할 지점이&nbsp;없습니다. 지점을 열고 비교를 누르면 네 곳까지 나란히 볼&nbsp;수&nbsp;있습니다.</p>
  <button class="button" onclick={() => app.show('spots')}>명소 보기</button>
{/if}

<style>
  table {
    width: calc(100% + 16px);
    margin: 0 -8px 12px;
    border-collapse: collapse;
  }

  thead th {
    padding: 0 8px 4px 0;
    font-size: 0.9375rem;
    font-weight: 400;
    color: var(--text-2);
    white-space: nowrap;
  }

  thead th:first-child {
    padding-left: 8px;
  }

  th {
    text-align: left;
  }

  tbody tr {
    position: relative;
    border-top: 1px solid var(--separator);
    cursor: pointer;
  }

  tbody tr:is(:hover, :has(.open:focus-visible)),
  tbody tr:has(:global([data-opened]:focus)) {
    background: var(--fill);
  }

  tbody tr:has(.open:active) {
    background: var(--fill-pressed);
  }

  tbody tr:has(.open:focus-visible) {
    outline: 3px solid var(--accent);
    outline-offset: -3px;
  }

  tbody th {
    width: 100%;
    font-weight: 400;
  }

  .open {
    display: grid;
    width: 100%;
    min-height: 56px;
    align-content: center;
    padding: 4px 8px;
    outline: 0;
    text-align: left;
  }

  /* A press anywhere on the row opens the place, except on what lies above this. */
  .open::after {
    content: '';
    position: absolute;
    inset: 0;
  }

  .own,
  .remove .icon-button {
    position: relative;
    z-index: 1;
  }

  .own {
    width: fit-content;
    cursor: text;
  }

  .open:has(+ .own) {
    min-height: 0;
    padding-bottom: 0;
  }

  .own {
    padding: 0 8px 4px;
    user-select: text;
  }

  .name {
    font-weight: 600;
    line-height: 1.35;
  }

  .best {
    display: inline-block;
    margin-left: 4px;
    padding: 0 8px;
    border: 1px solid var(--edge);
    border-radius: var(--radius-control);
    font-size: 0.9375rem;
    white-space: nowrap;
  }

  tbody tr:is(:hover, :has(:focus-visible)) :global(.footnote),
  tbody tr:has(:global([data-opened]:focus)) :global(.footnote) {
    color: var(--text);
  }

  td {
    padding-right: 8px;
    white-space: nowrap;
  }

  .time {
    font-weight: 600;
  }

  .remove {
    padding: 0;
  }

  .choices {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 8px;
  }

  .early {
    margin-bottom: 4px;
  }

  .note {
    margin-bottom: 12px;
  }

  /* Large text, wide letters or a small phone: time and direction move below the name. */
  .stacked thead {
    display: none;
  }

  .stacked tbody tr {
    display: grid;
    grid-template: 'name name remove' auto 'time direction remove' auto / auto minmax(0, 1fr) 44px;
    align-items: center;
    padding-bottom: 8px;
  }

  .stacked tbody th {
    grid-area: name;
  }

  .stacked .time {
    grid-area: time;
    padding-left: 8px;
  }

  .stacked .direction {
    grid-area: direction;
    white-space: normal;
  }

  .stacked .remove {
    grid-area: remove;
  }
</style>
