import type { ExpressionSpecification, LayerSpecification } from 'maplibre-gl'
import type { MapColors } from './colors'
import { FONT, spotLayers } from './spotLayers'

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
        'text-allow-overlap': true,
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

function markLayers(c: MapColors, scale: number): LayerSpecification[] {
  return [
    {
      id: 'marks',
      type: 'circle',
      source: 'marks',
      paint: {
        'circle-radius': ['case', ['==', ['get', 'type'], 'saved'], 13, 9],
        'circle-color': c.text,
        'circle-stroke-width': 2,
        'circle-stroke-color': c.halo,
      },
    },
    {
      id: 'mark-glyphs',
      type: 'symbol',
      source: 'marks',
      filter: ['==', ['get', 'type'], 'saved'],
      layout: { 'icon-image': 'saved-mark', 'icon-allow-overlap': true, 'icon-ignore-placement': true },
    },
    {
      id: 'mark-names',
      type: 'symbol',
      source: 'marks',
      layout: {
        'text-field': ['get', 'name'],
        'text-font': FONT,
        'text-size': 14 * scale,
        'text-variable-anchor': ['top', 'bottom', 'left', 'right'],
        'text-radial-offset': 1.2,
      },
      paint: { 'text-color': c.text, 'text-halo-color': c.halo, 'text-halo-width': 2 },
    },
    {
      /** Stands above the names and so takes its place first: no name ever covers another mark. */
      id: 'mark-space',
      type: 'symbol',
      source: 'marks',
      layout: { 'icon-image': 'space', 'icon-allow-overlap': true },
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
]
