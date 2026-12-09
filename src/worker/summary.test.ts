import { describe, expect, it } from 'vitest'
import { testRandom } from '../test/test-random'
import { applyMatrix } from '../core/apply'
import { complex } from '../core/complex'
import { gateMatrix } from '../core/gates'
import { fromAmplitudes, probabilities, zeroState } from '../core/state-vector'
import { FULL_OUTCOMES_MAX_QUBITS, summarizeState, topOutcomes } from './summary'

function bell() {
  const state = zeroState(2)
  applyMatrix(state, gateMatrix('H'), 0)
  applyMatrix(state, gateMatrix('X'), 1, [0])
  return state
}

describe('topOutcomes', () => {
  it('lists every non-zero outcome of a small register, sorted by index', () => {
    const outcomes = topOutcomes(bell())
    expect(Array.from(outcomes.indices)).toEqual([0, 3])
    expect(Array.from(outcomes.probabilities)).toEqual([
      expect.closeTo(0.5, 12),
      expect.closeTo(0.5, 12),
    ])
    expect(outcomes.truncated).toBe(false)
    expect(Array.from(outcomes.amplitudes)).toEqual([
      expect.closeTo(Math.SQRT1_2, 12),
      0,
      expect.closeTo(Math.SQRT1_2, 12),
      0,
    ])
  })

  it('keeps exactly the most likely outcomes of a large register', () => {
    const n = FULL_OUTCOMES_MAX_QUBITS + 2
    const random = testRandom(41)
    const raw = Array.from({ length: 1 << n }, () => complex(random() ** 6, 0))
    const norm = Math.hypot(...raw.map((c) => c.re))
    const state = fromAmplitudes(raw.map((c) => complex(c.re / norm)))
    const limit = 50

    const result = topOutcomes(state, limit)
    const expected = Array.from(probabilities(state).entries())
      .toSorted((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([index]) => index)
      .toSorted((a, b) => a - b)

    expect(result.truncated).toBe(true)
    expect(Array.from(result.indices)).toEqual(expected)
    expect(result.probabilities[0]).toBeCloseTo(probabilities(state)[expected[0] ?? 0], 15)
  })

  it('is not truncated when few outcomes are possible', () => {
    const n = FULL_OUTCOMES_MAX_QUBITS + 2
    const state = zeroState(n)
    applyMatrix(state, gateMatrix('H'), 5)
    const result = topOutcomes(state, 10)
    expect(Array.from(result.indices)).toEqual([0, 32])
    expect(result.truncated).toBe(false)
  })
})

describe('summarizeState', () => {
  it('reports P(1), Bloch vectors and outcomes', () => {
    const state = zeroState(2)
    applyMatrix(state, gateMatrix('X'), 1)
    applyMatrix(state, gateMatrix('H'), 0)
    const summary = summarizeState(state, 3, [])
    expect(summary.column).toBe(3)
    expect(Array.from(summary.qubitP1)).toEqual([expect.closeTo(0.5, 12), expect.closeTo(1, 12)])
    expect(Array.from(summary.bloch)).toEqual([
      expect.closeTo(1, 12),
      expect.closeTo(0, 12),
      expect.closeTo(0, 12),
      expect.closeTo(0, 12),
      expect.closeTo(0, 12),
      expect.closeTo(-1, 12),
    ])
    expect(Array.from(summary.outcomes.indices)).toEqual([2, 3])
  })
})
