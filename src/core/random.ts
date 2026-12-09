/**
 * Seedable pseudo-random numbers (xoshiro128**, seeded through splitmix32).
 *
 * Measurement is the only random part of the simulator. A seed makes runs reproducible, which
 * tests and shared results need. Not suitable for cryptography.
 */

/** Returns numbers uniformly distributed in [0, 1). */
export type Random = () => number

function splitmix32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x9e3779b9) >>> 0
    let z = state
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0
    return (z ^ (z >>> 16)) >>> 0
  }
}

function rotl(x: number, k: number): number {
  return ((x << k) | (x >>> (32 - k))) >>> 0
}

export function createRandom(seed: number): Random {
  if (!Number.isFinite(seed)) throw new RangeError('Seed must be a finite number')
  const next = splitmix32(Math.trunc(seed))
  let s0 = next()
  let s1 = next()
  let s2 = next()
  let s3 = next()

  return () => {
    const result = Math.imul(rotl(Math.imul(s1, 5) >>> 0, 7), 9) >>> 0
    const t = (s1 << 9) >>> 0
    s2 = (s2 ^ s0) >>> 0
    s3 = (s3 ^ s1) >>> 0
    s1 = (s1 ^ s2) >>> 0
    s0 = (s0 ^ s3) >>> 0
    s2 = (s2 ^ t) >>> 0
    s3 = rotl(s3, 11)
    return result / 4294967296
  }
}

/** A random seed for runs where the user did not choose one. */
export function randomSeed(): number {
  return Math.floor(Math.random() * 4294967296)
}
