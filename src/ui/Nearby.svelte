<script lang="ts">
  import Sunrise from '@lucide/svelte/icons/sunrise'
  import { tick } from 'svelte'
  import { app } from '../app.svelte'
  import { distanceBetween } from '../core/korea'
  import type { Estimate } from '../estimate.svelte'
  import { bearing, clock, direction, distance, minutesBetween } from '../format'
  import { KINDS, spotKey } from '../places'
  import Spinner from './Spinner.svelte'
  import { CAUSES } from './words'

  let { estimate, prominent = false }: { estimate: Estimate; prominent?: boolean } = $props()

  const nearby = $derived(estimate.nearby)
  const here = $derived(estimate.terrain?.clearTime)
  let section: HTMLElement

  async function find() {
    void estimate.findNearby()
    await tick()
    section.querySelector<HTMLElement>('[data-progress]')?.focus()
  }

  async function stop() {
    estimate.stopNearby()
    await tick()
    section.querySelector<HTMLElement>('button')?.focus()
  }
</script>

<section bind:this={section} class={prominent ? 'next' : undefined}>
  {#if !prominent || nearby}
    <h2 class="heading">근처에서 해가 더 일찍 보이는 명소</h2>
  {/if}
  {#if !nearby}
    <button class={['button', prominent && 'button--prominent wide']} onclick={find}>
      가까운 명소 찾기
    </button>
  {:else if !nearby.done}
    <div class="wait">
      <Spinner />
      <p class="message" tabindex="-1" data-progress>가까운 명소에서 해가 언제 보이는지 계산하고&nbsp;있습니다. {nearby.checked}/{nearby.total}</p>
      <button class="button" onclick={stop}>그만 찾기</button>
    </div>
  {/if}
  <div aria-live="polite">
    {#if nearby?.done}
      <p class="visually-hidden">찾은 명소 {nearby.found.length}곳</p>
      {#if nearby.missed}
        <p class="message">
          {nearby.missed}곳은 계산하지&nbsp;못했습니다. {CAUSES[nearby.cause ?? 'failed']}.
          <button class="link" onclick={find}>다시 찾기</button>
        </p>
      {/if}
      {#if !nearby.found.length && !nearby.missed}
        <p class="message">
          {nearby.total ? `가장 가까운 명소 ${nearby.total}곳에는 해가 더 일찍 보이는 곳이\u00a0없습니다.` : '50km 안에 명소가\u00a0없습니다.'}
          다른 지점을 지도에서 눌러 보세요.
        </p>
      {/if}
    {/if}
  </div>
  {#if nearby?.done && nearby.found.length}
    <ul>
      {#each nearby.found as { place: spot, clearTime } (spotKey(spot))}
        <li>
          <button class="row" data-row={spotKey(spot)} onclick={() => app.choose(spot, spotKey(spot))}>
            <Sunrise size="1.2em" />
            <span class="row__text">
              <span class="row__title">{spot.name}</span>
              <span class="footnote">
                약 {clock(clearTime)}{here ? `, 여기보다 ${minutesBetween(clearTime, here)}분 일찍` : ''}
              </span>
              <span class="footnote">
                {direction(bearing(estimate.place, spot))} {distance(distanceBetween(estimate.place, spot))}, {KINDS[
                  spot.kind
                ]}{spot.approximate ? ', 대략적인 위치' : ''}{spot.nameOnly ? ', 이름으로 짐작' : ''}
              </span>
            </span>
          </button>
        </li>
      {/each}
    </ul>
    <p class="footnote">가장 가까운 명소 {nearby.total}곳에서 산에 막히는지만 비교했습니다. 가까운 명소끼리는 구름 예보가 거의 같습니다.</p>
  {/if}
</section>

<style>
  .next {
    margin-top: 12px;
  }

  .wide {
    width: 100%;
  }

  .wait {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 12px;
  }

  .wait .message {
    flex: 1 1 10rem;
  }
</style>
