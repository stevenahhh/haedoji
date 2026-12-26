export interface MapColors {
  sun: string
  onSun: string
  /** Darker than a single spot, because a small count stands on it. */
  sunGroup: string
  spotQuiet: string
  spotQuietGroup: string
  onSpotQuiet: string
  text: string
  halo: string
}

/** The tokens of tokens.css, so the map and the panels never drift apart. */
export function readColors(): MapColors {
  const style = getComputedStyle(document.documentElement)
  const token = (name: string) => style.getPropertyValue(name).trim()
  return {
    sun: token('--sun'),
    onSun: token('--on-sun'),
    sunGroup: token('--sun-group'),
    spotQuiet: token('--spot-quiet'),
    spotQuietGroup: token('--spot-quiet-group'),
    onSpotQuiet: token('--on-spot-quiet'),
    text: token('--text'),
    halo: token('--map-halo'),
  }
}
