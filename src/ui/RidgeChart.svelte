<script lang="ts">
  import { EARTH_RADIUS_M, REFRACTION_K } from '../core/geo'
  import type { TerrainSunrise } from '../core/terrain'
  import { distance } from '../format'

  let { terrain }: { terrain: TerrainSunrise } = $props()

  const WIDTH = 348
  const HEIGHT = 140
  const BASE = 116
  const TOP = 26
  const SUN_X = 326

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
    const sight = (d: number) => eye + ((ridgeLevel - eye) * d) / ridge.distance
    const heights = [...points.map(({ h }) => h), sight(reach)]
    const low = Math.min(...heights)
    const span = Math.max(Math.max(...heights) - low, 60)
    const x = (d: number) => (d / reach) * WIDTH
    const y = (h: number) => BASE - ((h - low) / span) * (BASE - TOP)
    const line = points.map(({ d, h }) => `${x(d).toFixed(1)},${y(h).toFixed(1)}`)
    return {
      area: `M0,${HEIGHT} L${line.join(' L')} L${x(points[points.length - 1].d).toFixed(1)},${HEIGHT} Z`,
      eyeY: y(eye),
      sunY: y(sight((SUN_X / WIDTH) * reach)),
      ridgeX: x(ridge.distance),
      ridgeY: y(ridgeLevel),
    }
  })

  const ridge = $derived(terrain.horizon.ridge)
  const target = $derived(
    ridge.height > 0
      ? `${distance(ridge.distance)} 앞 지형, 해발 ${Math.round(ridge.height)}m`
      : `${distance(ridge.distance)} 앞 수평선`,
  )
</script>

<figure>
  <svg
    viewBox="0 0 {WIDTH} {HEIGHT}"
    role="img"
    aria-label="해발 {Math.round(terrain.ground)}m인 이 지점에서 {target} 위로 해가 보이는 단면"
  >
    <path class="land" d={chart.area} />
    <line class="sight" x1="0" y1={chart.eyeY} x2={SUN_X} y2={chart.sunY} />
    <circle class="sun" cx={SUN_X} cy={chart.sunY} r="9" />
    <circle class="mark" cx={chart.ridgeX} cy={chart.ridgeY} r="4" />
    <circle class="here" cx="7" cy={chart.eyeY} r="6" />
  </svg>
  <figcaption class="footnote">
    <span>이 지점, 해발 {Math.round(terrain.ground)}m</span>
    <span>{target}</span>
    <span>높이는 실제보다 크게 그렸습니다.</span>
  </figcaption>
</figure>

<style>
  svg {
    display: block;
    width: 100%;
    height: auto;
    border-radius: var(--radius-field);
    background: var(--fill);
  }

  .land {
    fill: var(--terrain);
    opacity: 0.55;
  }

  .sight {
    stroke: var(--sun);
    stroke-width: 2.5;
  }

  .sun {
    fill: var(--sun);
  }

  .mark {
    fill: var(--text);
  }

  .here {
    fill: var(--accent-fill);
    stroke: #ffffff;
    stroke-width: 2;
  }

  figcaption {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0 16px;
    margin-top: 8px;
  }
</style>
