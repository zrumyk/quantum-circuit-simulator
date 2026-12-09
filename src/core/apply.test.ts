import { describe, expect, it } from 'vitest'
import { applyDense, controlledOperator, swapOperator } from '../test/reference'
import { distinctQubits, randomInt, testRandom } from '../test/test-random'
import { applyMatrix, applySwap } from './apply'
import { approxEqual, complex } from './complex'
import { GATE_IDS, GATES, gateMatrix } from './gates'
import {
  amplitude,
  basisState,
  cloneState,
  fromAmplitudes,
  isNormalized,
  probabilities,
  type StateVector,
  zeroState,
} from './state-vector'

const SQRT1_2 = Math.SQRT1_2

function expectStatesEqual(actual: StateVector, expected: StateVector, tolerance = 1e-10) {
  expect(actual.numQubits).toBe(expected.numQubits)
  for (let k = 0; k < actual.amplitudes.length; k++) {
    expect(Math.abs(actual.amplitudes[k] - expected.amplitudes[k])).toBeLessThan(tolerance)
  }
}

/** A normalised random state, so tests do not only start from |0…0⟩. */
function randomState(numQubits: number, random: () => number): StateVector {
  const values = Array.from({ length: 1 << numQubits }, () =>
    complex(random() * 2 - 1, random() * 2 - 1),
  )
  const norm = Math.sqrt(values.reduce((s, v) => s + v.re * v.re + v.im * v.im, 0))
  return fromAmplitudes(values.map((v) => complex(v.re / norm, v.im / norm)))
}

describe('single-qubit gates', () => {
  it('X flips |0⟩ to |1⟩', () => {
    const state = zeroState(1)
    applyMatrix(state, gateMatrix('X'), 0)
    expect(Array.from(probabilities(state))).toEqual([0, 1])
  })

  it('H creates an equal superposition', () => {
    const state = zeroState(1)
    applyMatrix(state, gateMatrix('H'), 0)
    expect(approxEqual(amplitude(state, 0), complex(SQRT1_2))).toBe(true)
    expect(approxEqual(amplitude(state, 1), complex(SQRT1_2))).toBe(true)
  })

  it('acts on the right qubit (little-endian)', () => {
    const state = zeroState(3)
    applyMatrix(state, gateMatrix('X'), 2)
    // |100⟩ is index 4
    expect(probabilities(state)[4]).toBe(1)
  })

  it('rejects invalid qubits', () => {
    const state = zeroState(2)
    expect(() => applyMatrix(state, gateMatrix('X'), 2)).toThrow(RangeError)
    expect(() => applyMatrix(state, gateMatrix('X'), 0, [0])).toThrow(RangeError)
    expect(() => applySwap(state, 1, 1)).toThrow(RangeError)
  })
})

describe('multi-qubit gates', () => {
  it('H then CNOT makes the Bell state (|00⟩ + |11⟩)/√2', () => {
    const state = zeroState(2)
    applyMatrix(state, gateMatrix('H'), 0)
    applyMatrix(state, gateMatrix('X'), 1, [0])
    const p = probabilities(state)
    expect(p[0]).toBeCloseTo(0.5, 12)
    expect(p[1]).toBeCloseTo(0, 12)
    expect(p[2]).toBeCloseTo(0, 12)
    expect(p[3]).toBeCloseTo(0.5, 12)
  })

  it('Toffoli flips the target only when both controls are 1', () => {
    for (let input = 0; input < 8; input++) {
      const state = basisState(3, input)
      applyMatrix(state, gateMatrix('X'), 2, [0, 1])
      const expected = (input & 0b011) === 0b011 ? input ^ 0b100 : input
      expect(probabilities(state)[expected], `input ${input}`).toBe(1)
    }
  })

  it('SWAP exchanges qubit values', () => {
    const state = basisState(2, 0b01)
    applySwap(state, 0, 1)
    expect(probabilities(state)[0b10]).toBe(1)
  })

  it('Fredkin swaps only when the control is 1', () => {
    const off = basisState(3, 0b010)
    applySwap(off, 1, 2, [0])
    expect(probabilities(off)[0b010]).toBe(1)
    const on = basisState(3, 0b011)
    applySwap(on, 1, 2, [0])
    expect(probabilities(on)[0b101]).toBe(1)
  })
})

describe('agreement with the dense reference simulator', () => {
  it('matches on random circuits of 1–5 qubits from random states', () => {
    const random = testRandom(20261209)
    for (let trial = 0; trial < 40; trial++) {
      const n = 1 + (trial % 5)
      const engine = randomState(n, random)
      let reference = cloneState(engine)

      for (let step = 0; step < 12; step++) {
        const useSwap = n >= 2 && random() < 0.2
        if (useSwap) {
          const [a = 0, b = 1, ...rest] = distinctQubits(random, n, 2 + randomInt(random, n - 1))
          const controls = rest
          applySwap(engine, a, b, controls)
          reference = applyDense(swapOperator(n, a, b, controls), reference)
        } else {
          const id = GATE_IDS[randomInt(random, GATE_IDS.length)] ?? 'H'
          const params = GATES[id].params.map(() => (random() * 4 - 2) * Math.PI)
          const matrix = gateMatrix(id, params)
          const [target = 0, ...controls] = distinctQubits(random, n, 1 + randomInt(random, n))
          applyMatrix(engine, matrix, target, controls)
          reference = applyDense(controlledOperator(n, matrix, target, controls), reference)
        }
        expect(isNormalized(engine)).toBe(true)
      }
      expectStatesEqual(engine, reference)
    }
  })
})
