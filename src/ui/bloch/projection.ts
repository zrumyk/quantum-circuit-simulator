/**
 * Oblique projection of the Bloch ball onto a flat picture: z points up, y to the right and
 * x towards the viewer (drawn down and to the left). Used by the light 2D spheres in the circuit.
 */

/** How much of the x axis shows on screen; also the flattening of the equator ellipse. */
export const DEPTH = 0.38

export interface Point {
  readonly x: number
  readonly y: number
}

/** Screen offset from the centre (y grows downwards) for a Bloch vector, radius 1. */
export function project(x: number, y: number, z: number): Point {
  return { x: y - x * DEPTH * Math.SQRT1_2, y: -z + x * DEPTH * Math.SQRT1_2 }
}

/** Length of a Bloch vector, clamped to [0, 1]. */
export function blochLength(x: number, y: number, z: number): number {
  return Math.min(1, Math.hypot(x, y, z))
}

/** The Bloch vector of qubit `q` from an x, y, z array. */
export function blochAt(bloch: ArrayLike<number>, q: number): [number, number, number] {
  return [bloch[3 * q] ?? 0, bloch[3 * q + 1] ?? 0, bloch[3 * q + 2] ?? 0]
}
