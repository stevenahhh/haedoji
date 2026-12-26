import type { Map as MapLibre } from 'maplibre-gl'
import type { Spot } from '../places'
import type { MapColors } from './colors'

const SIZE = 18
const RATIO = 3
/** Empty images of the size of a mark and of the callout, which only keep names away. */
const SPACES = { space: [22, 22], 'callout-space': [196, 54] }
const KINDS: Record<Spot['kind'], string> = {
  coast:
    'M2 7c2.5 2 4.5 2 7 0s4.5-2 7 0 4.5 2 6 0M2 12c2.5 2 4.5 2 7 0s4.5-2 7 0 4.5 2 6 0M2 17c2.5 2 4.5 2 7 0s4.5-2 7 0 4.5 2 6 0',
  mountain: 'm8 4 4 8 4-5 6 13H2z',
  island: 'M6 14a6 6 0 0 1 12 0M2 18c2.5 2 4.5 2 7 0s4.5-2 7 0 4.5 2 6 0',
  inland: 'M12 21c5-5 7-8.5 7-11.5a7 7 0 0 0-14 0C5 12.5 7 16 12 21zM12 9.5v.01',
}
const BOOKMARK = 'M18 21l-6-4-6 4V4h12z'

async function draw(path: string, color: string): Promise<ImageBitmap> {
  const pixels = SIZE * RATIO
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${pixels}" height="${pixels}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`
  const image = new Image(pixels, pixels)
  image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`
  await image.decode()
  return createImageBitmap(image)
}

/** A new style drops all images, so this runs after every style load. */
export async function addGlyphs(map: MapLibre, colors: MapColors) {
  for (const [name, [width, height]] of Object.entries(SPACES)) {
    const data = new Uint8Array(width * height * 4)
    if (!map.hasImage(name)) map.addImage(name, { width, height, data })
  }
  const inks = { solid: colors.onSun, outlined: colors.sun, quiet: colors.onSpotQuiet }
  const glyphs = [
    ['saved-mark', BOOKMARK, colors.halo],
    ...Object.entries(KINDS).flatMap(([kind, path]) =>
      Object.entries(inks).map(([ink, color]) => [`${kind}-${ink}`, path, color]),
    ),
  ]
  await Promise.all(
    glyphs.map(async ([name, path, color]) => {
      const image = await draw(path, color)
      if (!map.hasImage(name)) map.addImage(name, image, { pixelRatio: RATIO })
    }),
  )
}
