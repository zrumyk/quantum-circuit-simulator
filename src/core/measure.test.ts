import { describe, expect, it } from 'vitest'
import { applyMatrix } from './apply'
import { complex } from './complex'
import { gateMatrix } from './gates'
import { measureQubit, probabilityOfOne, qubitProbabilities, sampleCounts } from './measure'
import { createRandom } from './random'
import { basisState, fromAmplitudes, isNormalized, probabilities, zeroState } from './state-vector'

function bell() {
  const state = zeroState(2)
  applyMatrix(state, gateMatrix('H'), 0)
  applyMatrix(state, gateMatrix('X'), 1, [0])
  return state
}

describe('random generator', () => {
  it('is reproducible for a seed and differs between seeds', () => {
    const a = createRandom(42)
    const b = createRandom(42)
    const c = createRandom(43)
    const seqA = Array.from({ length: 5 }, a)
    expect(Array.from({ length: 5 }, b)).toEqual(seqA)
    expect(Array.from({ length: 5 }, c)).not.toEqual(seqA)
  })

  it('produces values in [0, 1) with a uniform-looking distribution', () => {
    const random = createRandom(7)
    const buckets = Array.from({ length: 10 }, () => 0)
    const n = 100_000
    for (let k = 0; k < n; k++) {
      const x = random()
      expect(x >= 0 && x < 1).toBe(true)
      buckets[Math.floor(x * 10)] += 1
    }
    for (const count of buckets) expect(Math.abs(count - n / 10)).toBeLessThan(500)
  })

  it('rejects a non-finite seed', () => {
    expect(() => createRandom(Number.NaN)).toThrow(RangeError)
  })
})

describe('measurement probabilities', () => {
  it('computes P(1) per qubit', () => {
    const state = basisState(3, 0b101)
    expect(probabilityOfOne(state, 0)).toBe(1)
    expect(probabilityOfOne(state, 1)).toBe(0)
    expect(Array.from(qubitProbabilities(state))).toEqual([1, 0, 1])
    expect(Array.from(qubitProbabilities(bell()))).toEqual([
      expect.closeTo(0.5, 12),
      expect.closeTo(0.5, 12),
    ])
    expect(() => probabilityOfOne(state, 3)).toThrow(RangeError)
  })
})

describe('measureQubit', () => {
  it('is deterministic for basis states', () => {
    const random = createRandom(1)
    for (let k = 0; k < 20; k++) {
      expect(measureQubit(basisState(2, 0b10), 1, random)).toEqual({ outcome: 1, probability: 1 })
      expect(measureQubit(basisState(2, 0b10), 0, random)).toEqual({ outcome: 0, probability: 1 })
    }
  })

  it('collapses a Bell pair: the partner qubit then agrees with certainty', () => {
    const random = createRandom(2024)
    for (let k = 0; k < 50; k++) {
      const state = bell()
      const first = measureQubit(state, 0, random)
      expect(first.probability).toBeCloseTo(0.5, 12)
      expect(isNormalized(state)).toBe(true)
      const second = measureQubit(state, 1, random)
      expect(second.outcome).toBe(first.outcome)
      expect(second.probability).toBeCloseTo(1, 12)
    }
  })

  it('keeps relative phases of the surviving branch', () => {
    // (|00⟩ + i|01⟩ + |10⟩ − i|11⟩)/2, measure qubit 1 → qubit 0 stays (|0⟩ ± i|1⟩)/√2
    const state = fromAmplitudes([complex(0.5), complex(0, 0.5), complex(0.5), complex(0, -0.5)])
    const { outcome } = measureQubit(state, 1, createRandom(3))
    const base = outcome === 1 ? 2 : 0
    const sign = outcome === 1 ? -1 : 1
    expect(state.amplitudes[2 * base]).toBeCloseTo(Math.SQRT1_2, 12)
    expect(state.amplitudes[2 * (base + 1) + 1]).toBeCloseTo(sign * Math.SQRT1_2, 12)
  })

  it('produces outcome frequencies that follow the Born rule', () => {
    const random = createRandom(99)
    const theta = 2 * Math.acos(Math.sqrt(0.2)) // P(1) = 0.8
    let ones = 0
    const n = 20_000
    for (let k = 0; k < n; k++) {
      const state = zeroState(1)
      applyMatrix(state, gateMatrix('RY', [theta]), 0)
      ones += measureQubit(state, 0, random).outcome
    }
    // 4σ band: σ = √(n·p·(1−p)) ≈ 57
    expect(Math.abs(ones - 0.8 * n)).toBeLessThan(230)
  })
})

describe('sampleCounts', () => {
  it('samples a Bell state as only 00 and 11, about evenly, without changing it', () => {
    const state = bell()
    const before = Array.from(probabilities(state))
    const counts = sampleCounts(state, 10_000, createRandom(5))
    expect([...counts.keys()].toSorted()).toEqual([0, 3])
    expect((counts.get(0) ?? 0) + (counts.get(3) ?? 0)).toBe(10_000)
    expect(Math.abs((counts.get(0) ?? 0) - 5000)).toBeLessThan(200)
    expect(Array.from(probabilities(state))).toEqual(before)
  })

  it('handles zero shots and rejects invalid counts', () => {
    expect(sampleCounts(zeroState(1), 0, createRandom(1)).size).toBe(0)
    expect(() => sampleCounts(zeroState(1), -1, createRandom(1))).toThrow(RangeError)
    expect(() => sampleCounts(zeroState(1), 1.5, createRandom(1))).toThrow(RangeError)
  })
})
