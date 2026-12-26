import type { ExpressionSpecification, LayerSpecification } from 'maplibre-gl'
import type { MapColors } from './colors'
import { edge, FONT, spotLayers } from './spotLayers'

function forecastLayers(c: MapColors, scale: number): LayerSpecification[] {
  const isWinter: ExpressionSpecification = ['>', ['get', 'slope'], 0]
  const part = (name: string): ExpressionSpecification => ['==', ['get', 'part'], name]
  const round = { 'line-cap': 'round', 'line-join': 'round' } as const
  const ink = { 'text-color': c.text, 'text-halo-color': c.halo, 'text-halo-width': 2 }
  return [
    {
      id: 'path-edge',
      type: 'line',
      source: 'path',
      layout: round,
      paint: { 'line-color': c.halo, 'line-width': 9 },
    },
    {
      id: 'path-light',
      type: 'line',
      source: 'path',
      filter: part('light'),
      layout: round,
      paint: { 'line-color': c.sun, 'line-width': 5 },
    },
    {
      id: 'path-blocked',
      type: 'line',
      source: 'path',
      filter: part('blocked'),
      layout: round,
      paint: { 'line-color': c.text, 'line-width': 4, 'line-dasharray': [0.1, 2] },
    },
    {
      id: 'path-blocked-name',
      type: 'symbol',
      source: 'path',
      filter: part('blocked'),
      layout: {
        'symbol-placement': 'line',
        'text-field': '산에 막힌 구간',
        'text-font': FONT,
        'text-size': 13 * scale,
        'text-offset': [0, -1.1],
        'text-keep-upright': true,
      },
      paint: ink,
    },
    {
      id: 'path-light-name',
      type: 'symbol',
      source: 'path',
      filter: part('light-name'),
      layout: {
        'text-field': ['get', 'name'],
        'text-font': FONT,
        'text-size': 13 * scale,
        'text-anchor': 'left',
        'text-offset': [1.6, -1.1],
        'text-rotate': ['get', 'slope'],
        'text-rotation-alignment': 'map',
      },
      paint: ink,
    },
    {
      id: 'path-ridge',
      type: 'circle',
      source: 'path',
      filter: part('ridge'),
      paint: {
        'circle-radius': 6,
        'circle-color': c.text,
        'circle-stroke-width': 2,
        'circle-stroke-color': c.halo,
      },
    },
    {
      id: 'path-ridge-name',
      type: 'symbol',
      source: 'path',
      filter: part('ridge'),
      layout: {
        'text-field': ['get', 'name'],
        'text-font': FONT,
        'text-size': 14 * scale,
        /** The light falls towards the lower right in winter and rises to the upper right in summer. */
        'text-anchor': ['case', isWinter, 'top-right', 'top-left'],
        'text-justify': ['case', isWinter, 'right', 'left'],
        'text-offset': ['case', isWinter, ['literal', [-0.4, 0.5]], ['literal', [0.4, 0.5]]],
        'text-allow-overlap': true,
      },
      paint: ink,
    },
  ]
}

/** The chosen point and its callout lie over the map, so no name is drawn where they stand. */
const hereLayers = (scale: number): LayerSpecification[] =>
  (['space', 'callout-space'] as const).map((image) => ({
    id: `here-${image}`,
    type: 'symbol',
    source: 'path',
    filter: ['==', ['get', 'part'], 'here'],
    layout: {
      'icon-image': image,
      'icon-size': scale,
      'icon-allow-overlap': true,
      ...(image === 'callout-space' && { 'icon-anchor': 'bottom', 'icon-offset': [0, -12] }),
    },
  }))

/** Beyond this the name of a place no longer fits beside its mark on a phone and would be left out. */
const LARGEST_NAME = 1.5

/** Places that would lie on each other join; up to three of them are still named one by one. */
function markLayers(c: MapColors, scale: number): LayerSpecification[] {
  const isGroup: ExpressionSpecification = ['has', 'point_count']
  const isSaved: ExpressionSpecification = ['==', ['get', 'type'], 'saved']
  return [
    {
      id: 'marks',
      type: 'circle',
      source: 'marks',
      paint: {
        'circle-radius': ['case', isGroup, 11 * scale, isSaved, 13 * scale, 9 * scale],
        'circle-color': c.text,
        'circle-stroke-width': edge,
        'circle-stroke-color': c.halo,
      },
    },
    {
      id: 'mark-glyphs',
      type: 'symbol',
      source: 'marks',
      filter: ['all', ['!', isGroup], isSaved],
      layout: {
        'icon-image': 'saved-mark',
        'icon-size': scale,
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
      },
    },
    {
      id: 'mark-counts',
      type: 'symbol',
      source: 'marks',
      filter: isGroup,
      layout: {
        'text-field': ['get', 'point_count_abbreviated'],
        'text-font': FONT,
        'text-size': 14 * scale,
        'text-allow-overlap': true,
        'text-ignore-placement': true,
      },
      paint: { 'text-color': c.halo },
    },
    {
      id: 'mark-names',
      type: 'symbol',
      source: 'marks',
      layout: {
        'text-field': [
          'case',
          ['!', isGroup],
          ['get', 'name'],
          ['<=', ['get', 'point_count'], 3],
          ['get', 'names'],
          ['concat', '지점 ', ['get', 'point_count'], '곳'],
        ],
        'text-font': FONT,
        'text-size': 14 * Math.min(scale, LARGEST_NAME),
        'text-variable-anchor': [
          'top',
          'bottom',
          'left',
          'right',
          'top-left',
          'top-right',
          'bottom-left',
          'bottom-right',
        ],
        'text-radial-offset': 1.25,
        'text-padding': 0,
      },
      paint: { 'text-color': c.text, 'text-halo-color': c.halo, 'text-halo-width': 2 },
    },
    {
      /** Stands above the names and so takes its place first: no name ever covers another mark. */
      id: 'mark-space',
      type: 'symbol',
      source: 'marks',
      layout: { 'icon-image': 'space', 'icon-size': scale, 'icon-padding': 0, 'icon-allow-overlap': true },
    },
  ]
}

const seaAndIslet = (c: MapColors, scale: number): LayerSpecification[] =>
  (['east-sea', 'dokdo'] as const).map((id) => ({
    id,
    type: 'symbol',
    source: id,
    layout: {
      'text-field': ['get', 'name'],
      'text-font': FONT,
      'text-size': (id === 'dokdo' ? 13 : 16) * scale,
      ...(id === 'dokdo'
        ? { 'text-anchor': 'top', 'text-offset': [0, 0.9] }
        : { 'text-letter-spacing': 0.3 }),
    },
    paint: { 'text-color': c.text, 'text-halo-color': c.halo, 'text-halo-width': 1.2 },
  }))

/** Everything the product draws over the base map, from bottom to top. */
export const ownLayers = (c: MapColors, scale: number): LayerSpecification[] => [
  ...seaAndIslet(c, scale),
  ...spotLayers(c, scale),
  ...forecastLayers(c, scale),
  ...markLayers(c, scale),
  ...hereLayers(scale),
  {
    /** Where controls float over the map, so that no name is hidden behind them. */
    id: 'covers',
    type: 'symbol',
    source: 'covers',
    layout: { 'icon-image': 'space', 'icon-allow-overlap': true },
  },
]
