<script lang="ts">
  import ChevronLeft from '@lucide/svelte/icons/chevron-left'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'
  import { app } from '../app.svelte'
  import { dayLabel, nextSunriseDay, shiftDay } from '../format'

  const first = nextSunriseDay(Date.now())
  const newYear = `${Number(first.slice(0, 4)) + 1}-01-01`
  const newYearIsNear = first.slice(5, 7) === '12'
  let picker: HTMLInputElement
</script>

<div class="dates">
  <div class="stepper glass" role="group" aria-label="날짜">
    <button
      class="icon-button"
      aria-label="이전 날"
      title="이전 날"
      disabled={app.day <= first}
      onclick={() => app.setDay(shiftDay(app.day, -1))}
    >
      <ChevronLeft size={20} />
    </button>
    <button class="day" title="날짜 선택" onclick={() => picker.showPicker()}>
      <span class="visually-hidden">날짜 선택, 지금</span>
      {dayLabel(app.day)}
    </button>
    <input
      type="date"
      tabindex="-1"
      aria-hidden="true"
      min={first}
      value={app.day}
      bind:this={picker}
      onchange={() => app.setDay(picker.value)}
    />
    <button
      class="icon-button"
      aria-label="다음 날"
      title="다음 날"
      onclick={() => app.setDay(shiftDay(app.day, 1))}
    >
      <ChevronRight size={20} />
    </button>
  </div>
  {#if newYearIsNear && app.day !== newYear}
    <button class="new-year glass" onclick={() => app.setDay(newYear)}>새해 첫날</button>
  {/if}
</div>

<style>
  .dates {
    position: absolute;
    top: calc(var(--inset) + env(safe-area-inset-top));
    left: 404px;
    right: 68px;
    display: flex;
    justify-content: center;
    gap: 8px;
    pointer-events: none;
  }

  .stepper,
  .new-year {
    display: flex;
    align-items: center;
    border-radius: 23px;
    pointer-events: auto;
  }

  .stepper {
    position: relative;
  }

  .day {
    min-width: 8.5rem;
    min-height: 44px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .new-year {
    min-height: 46px;
    padding: 0 16px;
    font-weight: 600;
    color: var(--accent);
  }

  .day:hover,
  .new-year:hover {
    background-color: var(--fill-hover);
  }

  .day:active,
  .new-year:active {
    background-color: var(--fill-pressed);
  }

  input {
    position: absolute;
    bottom: 0;
    left: 50%;
    width: 1px;
    height: 1px;
    opacity: 0;
    pointer-events: none;
  }

  @media (max-width: 767px) {
    .dates {
      left: var(--inset);
      justify-content: flex-start;
      flex-wrap: wrap;
    }

    .day {
      min-width: 6.75rem;
    }

    .new-year {
      padding: 0 12px;
    }
  }
</style>
