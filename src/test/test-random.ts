/** Deterministic pseudo-random numbers for tests (mulberry32), so failures are reproducible. */
export function testRandom(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function randomInt(random: () => number, maxExclusive: number): number {
  return Math.floor(random() * maxExclusive)
}

/** Picks `count` distinct integers from 0…n-1. */
export function distinctQubits(random: () => number, n: number, count: number): number[] {
  const pool = Array.from({ length: n }, (_, k) => k)
  for (let k = pool.length - 1; k > 0; k--) {
    const j = randomInt(random, k + 1)
    ;[pool[k], pool[j]] = [pool[j], pool[k]]
  }
  return pool.slice(0, count)
}
