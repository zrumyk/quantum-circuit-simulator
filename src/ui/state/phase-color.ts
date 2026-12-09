/**
 * Colour of a complex phase: a cyclic OKLCH hue wheel with constant lightness, so no phase looks
 * "brighter" than another. Phase 0 is blue; the wheel turns with the angle. Colour is never the
 * only cue: the circle view also draws an arrow at the phase angle.
 */

/** Hue of phase 0, in degrees. */
const HUE_AT_ZERO = 250

/** Hue in degrees for a phase in radians. */
export function phaseHue(phase: number): number {
  const degrees = (phase * 180) / Math.PI
  return (((HUE_AT_ZERO + degrees) % 360) + 360) % 360
}

/** A CSS colour for the phase, adapted to the light and dark themes. */
export function phaseColor(phase: number): string {
  const hue = phaseHue(phase).toFixed(1)
  return `light-dark(oklch(0.6 0.15 ${hue}), oklch(0.76 0.13 ${hue}))`
}
