export interface MapColors {
  sun: string
  onSun: string
  spotQuiet: string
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
    spotQuiet: token('--spot-quiet'),
    onSpotQuiet: token('--on-spot-quiet'),
    text: token('--text'),
    halo: token('--map-halo'),
  }
}
