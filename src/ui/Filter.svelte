<script lang="ts">
  import { app } from '../app.svelte'
  import { KINDS, REGIONS } from '../places'
</script>

<div class="filter">
  <label>
    <span class="footnote">지역</span>
    <select bind:value={app.listing.region}>
      <option value="">전국</option>
      {#each REGIONS as name (name)}<option>{name}</option>{/each}
    </select>
  </label>
  <label>
    <span class="footnote">종류</span>
    <select bind:value={app.listing.kind}>
      <option value="">전체</option>
      {#each Object.entries(KINDS) as [key, label] (key)}<option value={key}>{label}</option>{/each}
    </select>
  </label>
</div>

<style>
  .filter {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 9.5rem), 1fr));
    gap: 8px 16px;
    margin: 8px 0;
  }

  .filter label {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  select {
    flex: 1;
    min-width: 0;
  }
</style>
