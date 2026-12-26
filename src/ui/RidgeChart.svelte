<script lang="ts">
  import { EARTH_RADIUS_M, REFRACTION_K } from '../core/geo'
  import type { TerrainSunrise } from '../core/terrain'
  import type { Estimate } from '../estimate.svelte'
  import { dayLabel, direction, distance } from '../format'

  let { estimate, terrain }: { estimate: Estimate; terrain: TerrainSunrise } = $props()

  const HEIGHT = 180
  const BASE = 132
  const TOP = 44
  /** The name of the point stands beside it, where no line of the chart ever passes. */
  let nameWidth = $state(30)
  const side = $derived(nameWidth + 14)
  let width = $state(348)

  const isBlocked = $derived(terrain.clearTime === null)
  const isHeldBack = $derived(isBlocked || (estimate.delay ?? 0) > 0)

  const chart = $derived.by(() => {
    const { ridge, profile } = terrain.horizon
    const reach = Math.max(ridge.distance * 1.35, 3_000)
    const level = (height: number, d: number) =>
      height - ((1 - REFRACTION_K) * d * d) / (2 * EARTH_RADIUS_M)
    const eye = terrain.ground
    const points = [
      { d: 0, h: eye },
      ...profile
        .filter((sample) => sample.distance <= reach)
        .map((sample) => ({ d: sample.distance, h: level(sample.height, sample.distance) })),
    ]
    const ridgeLevel = level(ridge.height, ridge.distance)
    const sunX = width - 34
    const x = (d: number) => side + (d / reach) * (width - side)
    const sight = (px: number) => eye + ((ridgeLevel - eye) * (px - side)) / (x(ridge.distance) - side)
    const heights = [...points.map(({ h }) => h), isBlocked ? ridgeLevel : sight(sunX)]
    const low = Math.min(...heights)
    const span = Math.max(Math.max(...heights) - low, 60)
    const y = (h: number) => BASE - ((h - low) / span) * (BASE - TOP)
    const line = points.map(({ d, h }) => `${x(d).toFixed(1)},${y(h).toFixed(1)}`)
    const end = x(points[points.length - 1].d).toFixed(1)
    return {
      area: `M${side},${BASE + 8} L${line.join(' L')} L${end},${BASE + 8} Z`,
      eyeY: y(eye),
      sunX,
      sunY: isBlocked ? Math.min(BASE - 10, y(ridgeLevel) + 34) : y(sight(sunX)),
      ridgeX: x(ridge.distance),
      ridgeY: y(ridgeLevel),
      ticks: [0, 0.5, 1].map((share) => ({
        at: side + share * (width - side),
        text: share ? distance(reach * share) : '0',
        anchor: share === 0 ? 'start' : share === 1 ? 'end' : 'middle',
      })),
    }
  })

  const ridge = $derived(terrain.horizon.ridge)
  const ridgeLabel = $derived(ridge.height > 0 ? `해발 ${Math.round(ridge.height)}m` : '수평선')
  const isNear = $derived(chart.ridgeX < side + 60)
  const anchorAt = (x: number) => (isNear ? 'start' : x > width - 90 ? 'end' : 'middle')
  const spoken = (metres: number) =>
    metres < 1_000 ? `${Math.round(metres)}미터` : `${distance(metres).replace('km', '')}킬로미터`
  const description = $derived(
    [
      `${estimate.place.name}, ${dayLabel(estimate.day)}, ${direction(terrain.azimuth)} ${Math.round(terrain.azimuth)}도 방향의 단면.`,
      `이 지점은 해발 ${spoken(terrain.ground)}이고`,
      ridge.height > 0
        ? `${spoken(ridge.distance)} 앞에 해발 ${spoken(ridge.height)}인 산이 있습니다.`
        : `${spoken(ridge.distance)} 앞 수평선까지 트여 있습니다.`,
      isBlocked ? '해는 3시간 안에 산 위로 보이지 않습니다.' : '그 위로 해가 보입니다.',
    ].join(' '),
  )
</script>

<figure bind:clientWidth={width}>
  <span class="name" aria-hidden="true" bind:offsetWidth={nameWidth}>여기</span>
  <svg viewBox="0 0 {width} {HEIGHT}" height={HEIGHT} role="img" aria-label={description}>
    <path class="land" d={chart.area} />
    {#if isHeldBack}
      <line class="blocked" x1={side} y1={chart.eyeY} x2={chart.ridgeX} y2={chart.ridgeY} />
    {/if}
    {#if !isBlocked}
      <line
        class="sight"
        x1={isHeldBack ? chart.ridgeX : side}
        y1={isHeldBack ? chart.ridgeY : chart.eyeY}
        x2={chart.sunX}
        y2={chart.sunY}
      />
    {/if}
    <circle class={isBlocked ? 'sun sun--hidden' : 'sun'} cx={chart.sunX} cy={chart.sunY} r="9" />
    <text x={chart.sunX} y={chart.sunY - 16} text-anchor="middle">{isBlocked ? '막힌 해' : '해'}</text>
    <circle class="mark" cx={chart.ridgeX} cy={chart.ridgeY} r="4" />
    <text
      x={isNear ? chart.ridgeX + 8 : chart.ridgeX}
      y={isNear ? Math.min(BASE - 6, chart.ridgeY + 24) : Math.max(14, chart.ridgeY - 12)}
      text-anchor={anchorAt(chart.ridgeX)}
    >
      {ridgeLabel}
    </text>
    <circle class="here" cx={side} cy={chart.eyeY} r="6" />
    <text x={side - 12} y={chart.eyeY + 5} text-anchor="end">여기</text>
    <line class="axis" x1={side} y1={BASE + 8} x2={width} y2={BASE + 8} />
    {#each chart.ticks as { at, text, anchor } (at)}
      <line class="axis" x1={at} y1={BASE + 8} x2={at} y2={BASE + 13} />
      <text class="tick" x={at} y={BASE + 30} text-anchor={anchor}>{text}</text>
    {/each}
  </svg>
  <figcaption class="footnote">
    여기서 {direction(terrain.azimuth)}으로 본 거리입니다. 여기는 해발 {Math.round(terrain.ground)}m이고 높이는
    실제보다 크게 그렸습니다.
  </figcaption>
</figure>

<style>
  svg {
    display: block;
    width: 100%;
    overflow: visible;
  }

  text {
    paint-order: stroke;
    stroke: var(--glass-solid);
    stroke-width: 4px;
    stroke-linejoin: round;
    fill: var(--text);
    font-size: 0.9375rem;
  }

  .tick {
    fill: var(--text-2);
  }

  .land {
    fill: var(--terrain);
    opacity: 0.8;
  }

  .axis {
    stroke: var(--edge);
  }

  .blocked {
    stroke: var(--text);
    stroke-width: 2.5;
    stroke-dasharray: 2 6;
    stroke-linecap: round;
  }

  .sight {
    stroke: var(--sun);
    stroke-width: 3;
  }

  .sun {
    fill: var(--sun);
  }

  .sun--hidden {
    fill: none;
    stroke: var(--text-2);
    stroke-width: 2;
    stroke-dasharray: 4 3;
  }

  .mark {
    fill: var(--text);
  }

  .here {
    fill: var(--point);
    stroke: var(--point-ring);
    stroke-width: 3;
  }

  .name {
    position: absolute;
    visibility: hidden;
    font-size: 0.9375rem;
  }

  figcaption {
    margin-top: 8px;
  }
</style>
