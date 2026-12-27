import type { Spot } from './places'

export interface Listing {
  query: string
  region: string
  kind: '' | Spot['kind']
  /** All matches of a search and not just the first. */
  all: boolean
}

export interface Entry {
  id: number
  depth: number
  listing: Listing
  scroll: number
  row: string | null
  /** The place came from the device, which the address does not tell. */
  located?: boolean
}

export const EVERYTHING: Listing = { query: '', region: '', kind: '', all: false }
