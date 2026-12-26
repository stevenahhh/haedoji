import type { FeatureCollection } from 'geojson'
import type {
  LayerSpecification,
  StyleSpecification,
  SymbolLayerSpecification,
} from 'maplibre-gl'
import type { MapColors } from './colors'
import { ownLayers } from './layers'
import { spotDots } from './spotLayers'

const NAME = ['coalesce', ['get', 'name:ko'], ['get', 'name']]
const KOREAN = ['match', NAME, '조선민주주의인민공화국', '북한', NAME]
const SMALLEST_PX = 11
/** The dark style asks for this image although its sprite has none. */
const MISSING_PATTERN = 'wood-pattern'
const LIMIT_MS = 15_000
export const VECTOR_SOURCE = 'openmaptiles'
const EMPTY: FeatureCollection = { type: 'FeatureCollection', features: [] }

const label = (name: string, lat: number, lon: number): FeatureCollection => ({
  type: 'FeatureCollection',
  features: [
    { type: 'Feature', properties: { name }, geometry: { type: 'Point', coordinates: [lon, lat] } },
  ],
})

type TextSize = NonNullable<SymbolLayerSpecification['layout']>['text-size']

/** Sizes follow the text size of the browser; an expression keeps its zoom levels. */
function scaled(size: TextSize, scale: number): TextSize {
  const fit = (px: number) => Math.max(SMALLEST_PX, px) * scale
  if (typeof size === 'number') return fit(size)
  if (!Array.isArray(size)) return fit(16)
  const [kind, curve, input, ...stops] = size as unknown[]
  if (kind !== 'interpolate') return fit(14)
  const outputs = stops.map((value, i) => (i % 2 && typeof value === 'number' ? fit(value) : value))
  return [kind, curve, input, ...outputs] as TextSize
}

/** Korean names in readable ink, and no dot icon that the sprite of the dark style lacks. */
function localize(layer: LayerSpecification, colors: MapColors, scale: number): LayerSpecification {
  if (layer.type !== 'symbol') return layer
  const layout = { ...layer.layout }
  const field = JSON.stringify(layout['text-field'] ?? '')
  if (field.includes('name:latin')) layout['text-field'] = KOREAN as typeof layout['text-field']
  if (JSON.stringify(layout['icon-image'] ?? '').includes('circle-11')) delete layout['icon-image']
  if (!layout['text-field']) return { ...layer, layout }
  layout['text-size'] = scaled(layout['text-size'], scale)
  const paint = { ...layer.paint, 'text-color': colors.text, 'text-halo-color': colors.halo, 'text-halo-width': 1.2 }
  return { ...layer, layout, paint }
}

/** A bare number on the map reads as a count of spots. */
const isRoadNumber = ({ type, ...layer }: LayerSpecification) => {
  const field = type === 'symbol' ? JSON.stringify((layer as SymbolLayerSpecification).layout?.['text-field'] ?? '') : ''
  return field.includes('ref') && !field.includes('name')
}

/** The base style with Korean names, relief, the light path and the sunrise spots. */
export async function loadStyle(isDark: boolean, c: MapColors, scale: number): Promise<StyleSpecification> {
  const base = isDark ? 'dark' : 'positron'
  const response = await fetch(`https://tiles.openfreemap.org/styles/${base}`, {
    signal: AbortSignal.timeout(LIMIT_MS),
  })
  if (!response.ok) throw new Error(`Map style: HTTP ${response.status}`)
  const style: StyleSpecification = await response.json()

  const layers = style.layers
    .filter((layer) => !JSON.stringify(layer.paint ?? {}).includes(MISSING_PATTERN))
    .filter((layer) => !isRoadNumber(layer))
    .map((layer) => localize(layer, c, scale))
  const firstLabel = layers.findIndex(({ type }) => type === 'symbol')
  layers.splice(firstLabel, 0, {
    id: 'relief',
    type: 'hillshade',
    source: 'relief',
    paint: { 'hillshade-exaggeration': 0.25 },
  })
  layers.splice(firstLabel + 1, 0, spotDots(c))
  layers.push(...ownLayers(c, scale))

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
      covers: { type: 'geojson', data: EMPTY },
      marks: {
        type: 'geojson',
        data: EMPTY,
        generateId: true,
        cluster: true,
        clusterRadius: 26 * scale,
        clusterMaxZoom: 15,
        clusterProperties: {
          names: [['concat', ['accumulated'], '\n', ['get', 'names']], ['get', 'brief']],
          found: ['+', ['case', ['==', ['get', 'type'], 'found'], 1, 0]],
        },
      },
      /** Every spot on its own, so the whole country shows even where the markers join in groups. */
      'spot-dots': { type: 'geojson', data: EMPTY },
      spots: { type: 'geojson', data: EMPTY, cluster: true, clusterRadius: 54 * scale, clusterMaxZoom: 13, generateId: true },
    },
  }
}
