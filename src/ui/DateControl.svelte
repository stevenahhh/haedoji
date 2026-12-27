<script lang="ts">
  import CalendarDays from '@lucide/svelte/icons/calendar-days'
  import Check from '@lucide/svelte/icons/check'
  import ChevronLeft from '@lucide/svelte/icons/chevron-left'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'
  import Sunrise from '@lucide/svelte/icons/sunrise'
  import { app } from '../app.svelte'
  import { dayLabel, dayWithYear, newYearAfter, shiftDay } from '../format'
  import { recallForTab, storeForTab } from '../storage'

  let {
    height = $bindable(),
    barHeight = $bindable(),
    covered,
  }: { height: number; barHeight: number; covered: boolean } = $props()

  let picker: HTMLInputElement
  const newYear = $derived(newYearAfter(app.firstDay))
  const newYearIsNear = $derived(app.firstDay.slice(5, 7) === '12')
  const isThisSeason = $derived(
    app.day.slice(0, 4) === app.firstDay.slice(0, 4) || app.day.slice(0, 7) === newYear.slice(0, 7),
  )
  const label = $derived(isThisSeason ? dayLabel(app.day) : dayWithYear(app.day))

  /** The last day before New Year was chosen, by the button, the arrows or the calendar. */
  let before = (recallForTab('before') as string | null) ?? app.firstDay

  $effect(() => {
    if (app.day === newYear) return
    before = app.day
    storeForTab('before', before)
  })

  function toggleNewYear() {
    if (app.day !== newYear) return app.setDay(newYear)
    app.setDay(before > app.firstDay ? before : app.firstDay)
  }

  function openCalendar() {
    try {
      picker.showPicker()
    } catch {
      picker.focus()
    }
  }
</script>

<div class="dates" bind:offsetHeight={height}>
  <div bind:offsetHeight={barHeight} data-cover class="stepper glass" role="group" aria-label="날짜">
    <button
      class="icon-button"
      aria-label="이전 날"
      title="이전 날"
      aria-disabled={app.day <= app.firstDay}
      onclick={() => app.setDay(shiftDay(app.day, -1))}
    >
      <ChevronLeft size="1.2em" />
    </button>
    <button class="day" title="날짜 선택" onclick={openCalendar}>
      <CalendarDays size="1.1rem" />
      <span class="visually-hidden">날짜 선택,</span>
      <span aria-live="polite">{label}</span>
    </button>
    <input
      type="date"
      tabindex="-1"
      aria-label="해돋이를 볼 날짜"
      min={app.firstDay}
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
      <ChevronRight size="1.2em" />
    </button>
  </div>
  {#if newYearIsNear}
    <button
      data-cover
      class={['new-year glass', covered && 'new-year--covered']}
      inert={covered}
      aria-pressed={app.day === newYear}
      onclick={toggleNewYear}
    >
      {#if app.day === newYear}<Check size="1.1em" strokeWidth={3} />{:else}<Sunrise size="1.1em" />{/if}
      새해 첫날 보기
    </button>
  {/if}
</div>

<style>
  .dates {
    position: absolute;
    z-index: 3;
    top: calc(var(--inset) + env(safe-area-inset-top));
    left: var(--free-left);
    right: var(--controls-space);
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
    pointer-events: none;
  }

  .stepper,
  .new-year {
    display: flex;
    align-items: center;
    border-radius: var(--radius-control);
    pointer-events: auto;
  }

  .stepper {
    position: relative;
  }

  .day {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-width: 9rem;
    min-height: 44px;
    padding: 0 4px;
    border-radius: var(--radius-control);
    font-weight: 600;
    white-space: nowrap;
  }

  .new-year {
    gap: 8px;
    min-height: 46px;
    padding: 0 16px 0 12px;
    font-weight: 600;
    white-space: nowrap;
  }

  .day:hover {
    background-color: var(--fill-hover);
  }

  .day:active {
    background-color: var(--fill-pressed);
  }

  .new-year:hover {
    --ground: color-mix(in srgb, var(--glass-solid) 88%, var(--text));
  }

  .new-year:active {
    --ground: color-mix(in srgb, var(--glass-solid) 76%, var(--text));
  }

  .new-year[aria-pressed='true'] {
    --line: var(--accent);
    --ground: color-mix(in srgb, var(--accent) 12%, var(--glass-solid));
    color: var(--accent-text);
  }

  .new-year[aria-pressed='true']:hover {
    --ground: color-mix(in srgb, var(--accent) 20%, var(--glass-solid));
  }

  .new-year[aria-pressed='true']:active {
    --ground: color-mix(in srgb, var(--accent) 32%, var(--glass-solid));
    color: var(--text);
  }

  .new-year--covered {
    visibility: hidden;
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

  /* The text grows as far as both arrows stay beside the map controls. */
  @media (max-width: 767px) {
    .dates {
      justify-content: flex-start;
    }

    .day {
      min-width: 8.7em;
      font-size: min(1.0625rem, (100vw - 192px - 1.1rem) / 6.6);
    }

    .new-year {
      padding: 0 12px;
      font-size: min(1.0625rem, 7vw);
    }
  }

  @media (max-width: 359px) {
    .day {
      min-width: 7em;
      font-size: min(1.0625rem, (100vw - 186px) / 6.6);
    }

    .day :global(svg) {
      display: none;
    }
  }
</style>
