import { describe, expect, it } from 'vitest'
import { approxEqual, complex } from './complex'
import {
  amplitude,
  basisLabel,
  basisState,
  cloneState,
  dimension,
  fidelity,
  fromAmplitudes,
  innerProduct,
  isNormalized,
  MAX_QUBITS,
  normalize,
  normSquared,
  probabilities,
  toAmplitudes,
  zeroState,
} from './state-vector'

const SQRT1_2 = Math.SQRT1_2

describe('state vector', () => {
  it('starts in |0…0⟩', () => {
    const state = zeroState(3)
    expect(dimension(state)).toBe(8)
    expect(state.amplitudes).toHaveLength(16)
    expect(amplitude(state, 0)).toEqual(complex(1, 0))
    expect(Array.from(probabilities(state))).toEqual([1, 0, 0, 0, 0, 0, 0, 0])
  })

  it('creates any basis state with little-endian indices', () => {
    // |q1 q0⟩ = |10⟩ is index 2
    const state = basisState(2, 2)
    expect(Array.from(probabilities(state))).toEqual([0, 0, 1, 0])
    expect(basisLabel(2, 2)).toBe('10')
    expect(basisLabel(1, 3)).toBe('001')
  })

  it('rejects invalid sizes and indices', () => {
    expect(() => zeroState(0)).toThrow(RangeError)
    expect(() => zeroState(MAX_QUBITS + 1)).toThrow(RangeError)
    expect(() => zeroState(1.5)).toThrow(RangeError)
    expect(() => basisState(2, 4)).toThrow(RangeError)
    expect(() => fromAmplitudes([complex(1), complex(0), complex(0)])).toThrow(RangeError)
  })

  it('round-trips explicit amplitudes', () => {
    const values = [complex(SQRT1_2), complex(0, SQRT1_2)]
    const state = fromAmplitudes(values)
    expect(state.numQubits).toBe(1)
    expect(toAmplitudes(state)).toEqual(values)
    expect(isNormalized(state)).toBe(true)
  })

  it('normalises in place', () => {
    const state = fromAmplitudes([complex(3), complex(0, 4)])
    expect(normSquared(state)).toBe(25)
    normalize(state)
    expect(isNormalized(state)).toBe(true)
    expect(approxEqual(amplitude(state, 1), complex(0, 0.8))).toBe(true)
    expect(() => normalize(fromAmplitudes([complex(0), complex(0)]))).toThrow(RangeError)
  })

  it('clones without sharing memory', () => {
    const original = zeroState(1)
    const copy = cloneState(original)
    copy.amplitudes[0] = 0
    expect(original.amplitudes[0]).toBe(1)
  })

  it('computes inner products and fidelity', () => {
    const plus = fromAmplitudes([complex(SQRT1_2), complex(SQRT1_2)])
    const minus = fromAmplitudes([complex(SQRT1_2), complex(-SQRT1_2)])
    expect(fidelity(plus, plus)).toBeCloseTo(1, 12)
    expect(fidelity(plus, minus)).toBeCloseTo(0, 12)
    // ⟨0|+⟩ = 1/√2
    expect(approxEqual(innerProduct(zeroState(1), plus), complex(SQRT1_2))).toBe(true)
    // a global phase does not change fidelity
    const phased = fromAmplitudes([complex(0, SQRT1_2), complex(0, SQRT1_2)])
    expect(fidelity(plus, phased)).toBeCloseTo(1, 12)
    expect(() => innerProduct(zeroState(1), zeroState(2))).toThrow(RangeError)
  })
})
