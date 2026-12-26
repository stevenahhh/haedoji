import type { ExpressionSpecification, LayerSpecification, Map as MapLibre } from 'maplibre-gl'
import type { MapColors } from './colors'

export const FONT = ['Noto Sans Bold']
export const NAMES_FROM_ZOOM = 8

/** The sign of a spot; an approximate one stands in an outlined marker. */
const kindGlyph = (ink: 'solid' | 'quiet'): ExpressionSpecification => [
  'concat',
  ['get', 'kind'],
  ['case', ['get', 'approximate'], '-outlined', `-${ink}`],
]

const state = (name: string): ExpressionSpecification => ['boolean', ['feature-state', name], false]

export function spotLayers(c: MapColors, scale: number): LayerSpecification[] {
  const isGroup: ExpressionSpecification = ['has', 'point_count']
  const edge: ExpressionSpecification = ['case', state('pressed'), 6, state('hover'), 4, 2]
  return [
    {
      id: 'spot-dots',
      type: 'circle',
      source: 'spot-dots',
      maxzoom: 12,
      paint: {
        'circle-radius': 3,
        'circle-color': c.sun,
        'circle-stroke-width': 1,
        'circle-stroke-color': c.halo,
      },
    },
    {
      id: 'spot-groups',
      type: 'circle',
      source: 'spots',
      filter: isGroup,
      paint: {
        'circle-radius': ['step', ['get', 'point_count'], 13 * scale, 10, 16 * scale, 100, 19 * scale],
        'circle-color': c.sun,
        'circle-stroke-width': edge,
        'circle-stroke-color': c.halo,
      },
    },
    {
      id: 'spots',
      type: 'circle',
      source: 'spots',
      filter: ['!', isGroup],
      paint: {
        'circle-radius': ['step', ['zoom'], 8 * scale, NAMES_FROM_ZOOM, 13 * scale],
        'circle-color': ['case', ['get', 'approximate'], c.halo, c.sun],
        'circle-stroke-width': edge,
        'circle-stroke-color': ['case', ['get', 'approximate'], c.sun, c.halo],
      },
    },
    {
      id: 'spot-kinds',
      type: 'symbol',
      source: 'spots',
      filter: ['!', isGroup],
      minzoom: NAMES_FROM_ZOOM,
      layout: {
        'icon-image': kindGlyph('solid'),
        'icon-size': scale,
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
      },
    },
    {
      id: 'spot-names',
      type: 'symbol',
      source: 'spots',
      filter: ['!', isGroup],
      minzoom: NAMES_FROM_ZOOM,
      layout: {
        'text-field': ['get', 'name'],
        'text-font': FONT,
        'text-size': 13 * scale,
        'text-variable-anchor': ['top', 'bottom', 'left', 'right'],
        'text-radial-offset': 1.3,
        'text-optional': true,
      },
      paint: { 'text-color': c.text, 'text-halo-color': c.halo, 'text-halo-width': 1.5 },
    },
    {
      id: 'spot-group-counts',
      type: 'symbol',
      source: 'spots',
      filter: isGroup,
      layout: {
        'text-field': ['get', 'point_count_abbreviated'],
        'text-font': FONT,
        'text-size': 14 * scale,
        'text-allow-overlap': true,
      },
      paint: { 'text-color': c.onSun },
    },
  ]
}

/** While a point is chosen the spots around it step back; a marked one has its name on the mark. */
export function inkSpots(map: MapLibre, c: MapColors, isMuted: boolean, marked: string[]) {
  const fill = isMuted ? c.spotQuiet : c.sun
  const isApproximate: ExpressionSpecification = ['get', 'approximate']
  map.setPaintProperty('spot-dots', 'circle-color', fill)
  map.setPaintProperty('spot-groups', 'circle-color', fill)
  map.setPaintProperty('spot-group-counts', 'text-color', isMuted ? c.onSpotQuiet : c.onSun)
  map.setPaintProperty('spots', 'circle-color', ['case', isApproximate, c.halo, fill])
  map.setPaintProperty('spots', 'circle-stroke-color', ['case', isApproximate, fill, c.halo])
  map.setLayoutProperty('spot-kinds', 'icon-image', kindGlyph(isMuted ? 'quiet' : 'solid'))
  map.setFilter('spot-names', [
    'all',
    ['!', ['has', 'point_count']],
    ['!', ['in', ['get', 'name'], ['literal', marked]]],
  ])
}
