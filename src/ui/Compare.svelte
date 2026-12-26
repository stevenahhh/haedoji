<script lang="ts">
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

  let table = $state<HTMLElement>()
  const order = $derived(bestFirst(app.compared))
  const reading = $derived(oldestReading(order))
  const note = $derived(
    [app.comparison.isBorrowed && '공유받은 목록입니다.', earlyNote(order)].filter(Boolean).join(' '),
  )
  const located = $derived(order.filter(({ place }) => place.located))
  const azimuthOf = ({ terrain }: Estimate) =>
    terrain ? `${direction(terrain.azimuth).replace('쪽', '')} ${Math.round(terrain.azimuth)}°` : ''

  function remove({ place }: Estimate, at: number) {
    app.comparison.toggle(place)
    void focusRowNear(table, '.open', at)
  }
</script>

{#if app.comparison.isBorrowed}
  <div class="choices">
    <button class="button" onclick={() => app.comparison.giveBack()}>내 목록 보기</button>
    <button class="button" onclick={() => app.comparison.adopt()}>내 목록으로 바꾸기</button>
  </div>
{/if}
{#if order.length}
  <div data-fit>
    <RetryAll estimates={order} done="{order.length}곳을 비교했습니다. 맨 앞은 {fullName(order[0].place)}입니다." />
    {#if note}<p class="footnote early">{note}</p>{/if}
    <table bind:this={table}>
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
            <td class="time">{sunriseTime(estimate) ?? (estimate.terrain ? '없음' : '')}</td>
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
    <p class="footnote note">볼 가능성이 큰 지점부터 보여 줍니다. 비슷하면 예보가 엇갈리지 않는 지점, 해가 일찍 보이는 지점 순입니다. {reading}</p>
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
  }

  thead th:first-child {
    padding-left: 8px;
  }

  th {
    text-align: left;
  }

  tbody tr {
    border-top: 1px solid var(--separator);
  }

  tbody tr:hover {
    background: var(--fill);
  }

  tbody tr:has(.open:focus-visible) {
    outline: 3px solid var(--accent);
    outline-offset: -3px;
    background: var(--fill);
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
    padding: 5px 8px;
    outline: 0;
    text-align: left;
  }

  .open:has(+ .own) {
    min-height: 0;
    padding-bottom: 0;
  }

  .own {
    padding: 0 8px 5px;
    user-select: text;
  }

  .open:active {
    opacity: 0.6;
  }

  .name {
    font-weight: 600;
    line-height: 1.35;
  }

  .best {
    display: inline-block;
    margin-left: 2px;
    padding: 0 7px;
    border: 1px solid var(--edge);
    border-radius: var(--radius-control);
    font-size: 0.8125rem;
    white-space: nowrap;
  }

  tbody tr:is(:hover, :has(:focus-visible)) :global(.footnote) {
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

  /* Large text or a small phone: time and direction move below the name. */
  @container (max-width: 19rem) {
    thead {
      display: none;
    }

    tbody tr {
      display: grid;
      grid-template: 'name name remove' auto 'time direction remove' auto / auto minmax(0, 1fr) 44px;
      align-items: center;
      padding-bottom: 6px;
    }

    tbody th {
      grid-area: name;
    }

    .time {
      grid-area: time;
      padding-left: 8px;
    }

    .direction {
      grid-area: direction;
    }

    .remove {
      grid-area: remove;
    }
  }
</style>
