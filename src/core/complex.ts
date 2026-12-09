/**
 * Complex scalars.
 *
 * Scalars (gate matrix entries, single amplitudes read out of a state) use small immutable
 * objects for readability. Large collections of amplitudes use interleaved `Float64Array`s
 * instead; see `state-vector.ts`.
 */

export interface Complex {
  readonly re: number
  readonly im: number
}

/** Default tolerance for floating-point comparisons in the engine. */
export const EPSILON = 1e-10

export function complex(re: number, im = 0): Complex {
  return { re, im }
}

export const ZERO: Complex = complex(0, 0)
export const ONE: Complex = complex(1, 0)
export const I: Complex = complex(0, 1)

export function add(a: Complex, b: Complex): Complex {
  return complex(a.re + b.re, a.im + b.im)
}

export function sub(a: Complex, b: Complex): Complex {
  return complex(a.re - b.re, a.im - b.im)
}

export function mul(a: Complex, b: Complex): Complex {
  return complex(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re)
}

export function scale(a: Complex, factor: number): Complex {
  return complex(a.re * factor, a.im * factor)
}

export function conj(a: Complex): Complex {
  return complex(a.re, -a.im)
}

/** Squared magnitude |a|², the probability weight of an amplitude. */
export function abs2(a: Complex): number {
  return a.re * a.re + a.im * a.im
}

export function abs(a: Complex): number {
  return Math.hypot(a.re, a.im)
}

/** Phase angle in (-π, π]. */
export function arg(a: Complex): number {
  return Math.atan2(a.im, a.re)
}

/** e^{iθ} */
export function expi(theta: number): Complex {
  return complex(Math.cos(theta), Math.sin(theta))
}

/** Complex number from polar form r·e^{iθ}. */
export function fromPolar(r: number, theta: number): Complex {
  return complex(r * Math.cos(theta), r * Math.sin(theta))
}

export function approxEqual(a: Complex, b: Complex, tolerance = EPSILON): boolean {
  return Math.abs(a.re - b.re) <= tolerance && Math.abs(a.im - b.im) <= tolerance
}

/** Human-readable form, e.g. `0.7071+0.7071i`. Intended for debugging and test messages. */
export function format(a: Complex, digits = 4): string {
  const re = a.re.toFixed(digits)
  const sign = a.im < 0 || Object.is(a.im, -0) ? '-' : '+'
  return `${re}${sign}${Math.abs(a.im).toFixed(digits)}i`
}
