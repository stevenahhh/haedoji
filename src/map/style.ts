import type { FeatureCollection } from 'geojson'
import type { LayerSpecification, StyleSpecification } from 'maplibre-gl'
import { SPOTS } from '../places'

const KOREAN = ['coalesce', ['get', 'name:ko'], ['get', 'name']]
const FONT = ['Noto Sans Bold']
const NAMES_FROM_ZOOM = 8
const EMPTY: FeatureCollection = { type: 'FeatureCollection', features: [] }

const COLORS = {
  light: { sun: '#c55300', onSun: '#ffffff', edge: '#ffffff', terrain: '#59616b', text: '#1d1d1f' },
  dark: { sun: '#ffa056', onSun: '#1d1d1f', edge: '#1d1d1f', terrain: '#b4bcc6', text: '#f5f5f7' },
}

const spots: FeatureCollection = {
  type: 'FeatureCollection',
  features: SPOTS.map(({ name, lat, lon }, index) => ({
    type: 'Feature',
    properties: { index, name },
    geometry: { type: 'Point', coordinates: [lon, lat] },
  })),
}

const label = (name: string, lat: number, lon: number): FeatureCollection => ({
  type: 'FeatureCollection',
  features: [
    { type: 'Feature', properties: { name }, geometry: { type: 'Point', coordinates: [lon, lat] } },
  ],
})

/** Korean names only, and no dot icon that the sprite of the dark style lacks. */
function localize(layer: LayerSpecification): LayerSpecification {
  if (layer.type !== 'symbol') return layer
  const layout = { ...layer.layout }
  if (JSON.stringify(layout['text-field'] ?? '').includes('name:latin')) {
    layout['text-field'] = KOREAN as typeof layout['text-field']
  }
  if (JSON.stringify(layout['icon-image'] ?? '').includes('circle-11')) delete layout['icon-image']
  return { ...layer, layout }
}

/** The base style with Korean names, relief, the light path and every sunrise spot. */
export async function loadStyle(theme: keyof typeof COLORS): Promise<StyleSpecification> {
  const base = theme === 'dark' ? 'dark' : 'positron'
  const response = await fetch(`https://tiles.openfreemap.org/styles/${base}`)
  if (!response.ok) throw new Error(`Map style: HTTP ${response.status}`)
  const style: StyleSpecification = await response.json()
  const c = COLORS[theme]

  const layers = style.layers.map(localize)
  const firstLabel = layers.findIndex(({ type }) => type === 'symbol')
  layers.splice(firstLabel, 0, {
    id: 'relief',
    type: 'hillshade',
    source: 'relief',
    paint: { 'hillshade-exaggeration': 0.25 },
  })

  layers.push(
    {
      id: 'east-sea',
      type: 'symbol',
      source: 'east-sea',
      layout: {
        'text-field': ['get', 'name'],
        'text-font': FONT,
        'text-size': 16,
        'text-letter-spacing': 0.3,
      },
      paint: { 'text-color': c.terrain, 'text-halo-color': c.edge, 'text-halo-width': 1 },
    },
    {
      id: 'dokdo',
      type: 'symbol',
      source: 'dokdo',
      maxzoom: NAMES_FROM_ZOOM,
      layout: {
        'text-field': ['get', 'name'],
        'text-font': FONT,
        'text-size': 13,
        'text-offset': [0, 0.9],
        'text-anchor': 'top',
      },
      paint: { 'text-color': c.text, 'text-halo-color': c.edge, 'text-halo-width': 1.5 },
    },
    {
      id: 'path-edge',
      type: 'line',
      source: 'path',
      filter: ['==', ['geometry-type'], 'LineString'],
      layout: { 'line-cap': 'round' },
      paint: { 'line-color': c.edge, 'line-width': 8, 'line-opacity': 0.85 },
    },
    {
      id: 'path-light',
      type: 'line',
      source: 'path',
      filter: ['==', ['get', 'part'], 'light'],
      layout: { 'line-cap': 'round' },
      paint: { 'line-color': c.sun, 'line-width': 4 },
    },
    {
      id: 'path-shadow',
      type: 'line',
      source: 'path',
      filter: ['==', ['get', 'part'], 'shadow'],
      paint: { 'line-color': c.terrain, 'line-width': 4, 'line-dasharray': [1.5, 1] },
    },
    {
      id: 'path-ridge',
      type: 'circle',
      source: 'path',
      filter: ['==', ['get', 'part'], 'ridge'],
      paint: {
        'circle-radius': 6,
        'circle-color': c.terrain,
        'circle-stroke-color': c.edge,
        'circle-stroke-width': 2,
      },
    },
    {
      id: 'path-ridge-name',
      type: 'symbol',
      source: 'path',
      filter: ['==', ['get', 'part'], 'ridge'],
      layout: {
        'text-field': ['get', 'name'],
        'text-font': FONT,
        'text-size': 13,
        'text-offset': [0, 1],
        'text-anchor': 'top',
        'text-allow-overlap': true,
      },
      paint: { 'text-color': c.text, 'text-halo-color': c.edge, 'text-halo-width': 2 },
    },
    {
      id: 'spot-groups',
      type: 'circle',
      source: 'spots',
      filter: ['has', 'point_count'],
      paint: {
        'circle-radius': ['step', ['get', 'point_count'], 16, 10, 20, 30, 24],
        'circle-color': c.sun,
        'circle-stroke-color': c.edge,
        'circle-stroke-width': 2,
      },
    },
    {
      id: 'spots',
      type: 'circle',
      source: 'spots',
      filter: ['!', ['has', 'point_count']],
      paint: {
        'circle-radius': 8,
        'circle-color': c.sun,
        'circle-stroke-color': c.edge,
        'circle-stroke-width': 2,
      },
    },
    {
      id: 'spot-names',
      type: 'symbol',
      source: 'spots',
      minzoom: NAMES_FROM_ZOOM,
      filter: ['!', ['has', 'point_count']],
      layout: {
        'text-field': ['get', 'name'],
        'text-font': FONT,
        'text-size': 13,
        'text-offset': [0, 0.9],
        'text-anchor': 'top',
        'text-optional': true,
      },
      paint: { 'text-color': c.text, 'text-halo-color': c.edge, 'text-halo-width': 1.5 },
    },
    {
      id: 'spot-group-counts',
      type: 'symbol',
      source: 'spots',
      filter: ['has', 'point_count'],
      layout: {
        'text-field': ['get', 'point_count_abbreviated'],
        'text-font': FONT,
        'text-size': 14,
        'text-padding': 14,
        'text-allow-overlap': true,
      },
      paint: { 'text-color': c.onSun },
    },
  )

  return {
    ...style,
    layers,
    sources: {
      ...style.sources,
      relief: {
        type: 'raster-dem',
        tiles: ['https://tiles.mapterhorn.com/{z}/{x}/{y}.webp'],
        encoding: 'terrarium',
        tileSize: 512,
        maxzoom: 12,
        attribution: '<a href="https://mapterhorn.com/attribution">© Mapterhorn</a>',
      },
      'east-sea': { type: 'geojson', data: label('동해', 38.1, 130.6) },
      dokdo: { type: 'geojson', data: label('독도', 37.2421, 131.8647) },
      path: { type: 'geojson', data: EMPTY },
      spots: { type: 'geojson', data: spots, cluster: true, clusterRadius: 36, clusterMaxZoom: 11 },
    },
  }
}
