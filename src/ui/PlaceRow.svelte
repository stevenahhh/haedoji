<script lang="ts">
  import type Sunrise from '@lucide/svelte/icons/sunrise'
  import { app } from '../app.svelte'
  import { spotKey, type Place } from '../places'

  let {
    place,
    icon: Icon,
    filled = false,
    result = false,
  }: { place: Place; icon: typeof Sunrise; filled?: boolean; result?: boolean } = $props()

  const key = $derived(spotKey(place))
</script>

<button
  class="row"
  data-row={key}
  onclick={() => (result ? app.chooseResult(place, key) : app.choose(place, key))}
>
  <Icon size="1.2em" fill={filled ? 'currentColor' : 'none'} />
  <span class="row__text">
    <span class="row__title">{place.name}</span>
    {#if place.detail}<span class="footnote">{place.detail}</span>{/if}
  </span>
</button>
