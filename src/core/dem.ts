import { RAD, type Point } from './geo'
import type { ElevationSource } from './terrain'

const TILE_SIZE = 512
/** Mapterhorn serves South Korea up to zoom 12, about 15 m per pixel. */
const ZOOM = { near: 12, far: 9 }
const MAX_TILES = 200
const TIMEOUT_MS = 15_000

/** Turns an encoded tile into RGBA bytes without any color conversion. */
export type TileDecoder = (tile: Blob) => Promise<ArrayLike<number>>

export class TerrainTiles implements ElevationSource {
  #tiles = new Map<string, Promise<Float32Array | null>>()
  #decode: TileDecoder

  constructor(decode: TileDecoder) {
    this.#decode = decode
  }

  async elevation({ lat, lon }: Point, detail: 'near' | 'far'): Promise<number> {
    const zoom = ZOOM[detail]
    const size = TILE_SIZE * 2 ** zoom
    const x = ((lon + 180) / 360) * size - 0.5
    const y = ((1 - Math.asinh(Math.tan(lat * RAD)) / Math.PI) / 2) * size - 0.5
    const left = Math.floor(x)
    const top = Math.floor(y)
    const [nw, ne, sw, se] = await Promise.all([
      this.#pixel(zoom, left, top),
      this.#pixel(zoom, left + 1, top),
      this.#pixel(zoom, left, top + 1),
      this.#pixel(zoom, left + 1, top + 1),
    ])
    const fx = x - left
    const fy = y - top
    return (nw * (1 - fx) + ne * fx) * (1 - fy) + (sw * (1 - fx) + se * fx) * fy
  }

  async #pixel(zoom: number, x: number, y: number): Promise<number> {
    const tile = await this.#tile(zoom, Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE))
    return tile ? tile[(y % TILE_SIZE) * TILE_SIZE + (x % TILE_SIZE)] : 0
  }

  #tile(zoom: number, x: number, y: number): Promise<Float32Array | null> {
    const key = `${zoom}/${x}/${y}`
    const known = this.#tiles.get(key)
    if (known) return known
    const tile = this.#load(key)
    this.#tiles.set(key, tile)
    tile.catch(() => this.#tiles.delete(key))
    if (this.#tiles.size > MAX_TILES) {
      const oldest = this.#tiles.keys().next().value
      if (oldest) this.#tiles.delete(oldest)
    }
    return tile
  }

  /** Null means open sea: the source has no tile where there is no land. */
  async #load(key: string): Promise<Float32Array | null> {
    const response = await fetch(`https://tiles.mapterhorn.com/${key}.webp`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (response.status === 404) return null
    if (!response.ok) throw new Error(`Terrain tile ${key}: HTTP ${response.status}`)
    const rgba = await this.#decode(await response.blob())
    const heights = new Float32Array(TILE_SIZE * TILE_SIZE)
    for (let i = 0; i < heights.length; i++) {
      const height = rgba[i * 4] * 256 + rgba[i * 4 + 1] + rgba[i * 4 + 2] / 256 - 32_768
      heights[i] = Math.max(0, height)
    }
    return heights
  }
}

/** Raised when the browser changes canvas pixels to prevent fingerprinting. */
export class DistortedCanvasError extends Error {}

const canvasIsExact = (() => {
  let exact: boolean | undefined
  return () => (exact ??= probeCanvas())
})()

function probeCanvas(): boolean {
  const size = 16
  const context = new OffscreenCanvas(size, size).getContext('2d', { willReadFrequently: true })
  if (!context) return false
  const written = new ImageData(size, size)
  written.data.forEach((_, i) => (written.data[i] = i % 4 === 3 ? 255 : (i * 7) % 256))
  context.putImageData(written, 0, 0)
  const read = context.getImageData(0, 0, size, size).data
  return written.data.every((value, i) => value === read[i])
}

export const decodeInBrowser: TileDecoder = async (tile) => {
  if (!canvasIsExact()) throw new DistortedCanvasError()
  const bitmap = await createImageBitmap(tile, {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  })
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('Canvas 2D is not available')
  context.drawImage(bitmap, 0, 0)
  bitmap.close()
  return context.getImageData(0, 0, canvas.width, canvas.height).data
}
