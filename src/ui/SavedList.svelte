<script lang="ts">
  import Bookmark from '@lucide/svelte/icons/bookmark'
  import X from '@lucide/svelte/icons/x'
  import { tick } from 'svelte'
  import { app } from '../app.svelte'
  import { bestFirst } from '../compare'
  import { fullName, spotKey, type Place } from '../places'
  import { store } from '../storage'
  import Outlook from './Outlook.svelte'
  import RetryAll from './RetryAll.svelte'
  import { oldestReading, sunriseTime } from './words'

  let list = $state<HTMLElement>()
  const shown = $derived(app.bestSavedFirst ? bestFirst(app.savedEstimates) : app.savedEstimates)
  const reading = $derived(oldestReading(app.savedEstimates))
  const rows = $derived(
    shown.map((estimate) => ({
      place: estimate.place,
      estimate,
      time: sunriseTime(estimate),
    })),
  )

  async function remove(place: Place, at: number) {
    app.saved.toggle(place)
    await tick()
    const left = list?.querySelectorAll<HTMLElement>('.row')
    const next = left?.[Math.min(at, left.length - 1)]
    ;(next ?? document.querySelector<HTMLElement>('[data-view-title]'))?.focus()
  }
</script>

{#if rows.length}
  <RetryAll estimates={app.savedEstimates} done="{rows.length}곳의 예보를 받았습니다." />
  {#if rows.length > 1}
    <label class="order">
      <span class="footnote">순서</span>
      <select bind:value={app.bestSavedFirst} onchange={() => store('bestFirst', app.bestSavedFirst)}>
        <option value={false}>최근에 저장한 순서</option>
        <option value={true}>해돋이 보기 좋은 순서</option>
      </select>
    </label>
  {/if}
  <ul bind:this={list}>
    {#each rows as { place, estimate, time }, i (spotKey(place))}
      <li>
        <button class="row" data-row={spotKey(place)} onclick={() => app.choose(place, spotKey(place))}>
          <Bookmark size="1.2em" fill="currentColor" />
          <span class="row__text">
            <span class="row__title">{place.name}</span>
            {#if place.detail}<span class="footnote">{place.detail}</span>{/if}
            <span class="answer">
              {#if time}<span>약 {time}</span>{/if}
              <Outlook {estimate} known={place.detail?.includes('대략적인 위치') ? ['position'] : []} />
            </span>
          </span>
        </button>
        <button
          class="icon-button"
          aria-label="{fullName(place)} 저장 취소"
          title="저장 취소"
          onclick={() => remove(place, i)}
        >
          <X size="1.1em" />
        </button>
      </li>
    {/each}
  </ul>
{:else}
  <p class="message">아직 저장한 지점이 없습니다. 지점을 열고 저장을 누르면 여기에 모입니다.</p>
  <button class="button" onclick={() => app.show('spots')}>명소 보기</button>
{/if}
<p class="footnote note">
  {reading ?? ''}
  저장한 지점은 이 브라우저에만 있습니다. 다른 기기에서는 보이지 않고 브라우저 자료를 지우면 함께 사라집니다.
</p>

<style>
  .order {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 4px;
  }

  select {
    flex: 1;
    min-width: 0;
  }

  li {
    display: flex;
    align-items: center;
    gap: 4px;
  }

  .answer {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 10px;
  }

  .note {
    margin-top: 20px;
  }
</style>
