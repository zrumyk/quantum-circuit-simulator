import { describe, expect, it } from 'vitest'
import { testRandom } from '../test/test-random'
import { applyMatrix, applySwap, applySwapSubspace } from './apply'
import type { Operation } from './circuit'
import { complex, expi, mul } from './complex'
import {
  GATE_IDS,
  GATES,
  gateMatrix,
  isUnitary,
  type Matrix2,
  matricesApproxEqual,
  multiply2,
  uMatrix,
} from './gates'
import { applyOperationPower, gatePowerMatrix, interpolateColumn, matrixPower } from './interpolate'
import { applyOperation } from './simulator'
import { createRandom } from './random'
import { basisState, cloneState, fidelity, probabilities, zeroState } from './state-vector'

const PI = Math.PI
const g = (id: Parameters<typeof gateMatrix>[0], ...params: number[]) => gateMatrix(id, params)

/** A random unitary with a random global phase. */
function randomUnitary(random: () => number): Matrix2 {
  const u = uMatrix(random() * PI, (random() * 2 - 1) * PI, (random() * 2 - 1) * PI)
  const phase = expi((random() * 2 - 1) * PI)
  return u.map((x) => mul(phase, x)) as unknown as Matrix2
}

describe('matrixPower', () => {
  it('gives I at t = 0 and U at t = 1, and stays unitary in between', () => {
    const random = testRandom(11)
    const matrices = [
      ...GATE_IDS.map((id) =>
        gateMatrix(
          id,
          GATES[id].params.map(() => random() * 7 - 3.5),
        ),
      ),
      ...Array.from({ length: 50 }, () => randomUnitary(random)),
    ]
    for (const m of matrices) {
      expect(matricesApproxEqual(matrixPower(m, 0), g('I'))).toBe(true)
      expect(matricesApproxEqual(matrixPower(m, 1), m, 1e-9)).toBe(true)
      for (const t of [0.1, 0.37, 0.5, 0.9]) expect(isUnitary(matrixPower(m, t))).toBe(true)
    }
  })

  it('composes: Uˢ·Uᵗ = Uˢ⁺ᵗ', () => {
    const random = testRandom(12)
    for (let k = 0; k < 30; k++) {
      const m = randomUnitary(random)
      const s = random()
      const t = random()
      const product = multiply2(matrixPower(m, s), matrixPower(m, t))
      expect(matricesApproxEqual(product, matrixPower(m, s + t), 1e-9)).toBe(true)
    }
  })

  it('matches the textbook roots of gates', () => {
    expect(matricesApproxEqual(matrixPower(g('X'), 0.5), g('SX'))).toBe(true)
    expect(matricesApproxEqual(matrixPower(g('Z'), 0.5), g('S'))).toBe(true)
    expect(matricesApproxEqual(matrixPower(g('Z'), 0.25), g('T'))).toBe(true)
    expect(matricesApproxEqual(matrixPower(g('S'), 0.5), g('T'))).toBe(true)
    // Zᵗ is the phase gate P(πt)
    expect(matricesApproxEqual(matrixPower(g('Z'), 0.3), g('P', 0.3 * PI))).toBe(true)
  })

  it('treats a pure global phase as no rotation', () => {
    const minusI: Matrix2 = [complex(-1), complex(0), complex(0), complex(-1)]
    const half = matrixPower(minusI, 0.5)
    expect(matricesApproxEqual(half, [complex(0, 1), complex(0), complex(0), complex(0, 1)])).toBe(
      true,
    )
  })

  it('takes the shortest path: Xᵗ|0⟩ moves P(1) monotonically from 0 to 1', () => {
    let previous = -1
    for (let k = 0; k <= 20; k++) {
      const state = zeroState(1)
      applyMatrix(state, matrixPower(g('X'), k / 20), 0)
      const p1 = probabilities(state)[1]
      expect(p1).toBeCloseTo(Math.sin((PI * k) / 40) ** 2, 12)
      expect(p1).toBeGreaterThan(previous)
      previous = p1
    }
  })

  it('rejects a non-finite exponent', () => {
    expect(() => matrixPower(g('X'), Number.NaN)).toThrow(RangeError)
  })
})

describe('gatePowerMatrix', () => {
  it('scales the angle of rotation and phase gates', () => {
    for (const id of ['RX', 'RY', 'RZ', 'P'] as const) {
      expect(matricesApproxEqual(gatePowerMatrix(id, [3 * PI], 0.4), g(id, 1.2 * PI))).toBe(true)
    }
  })

  it('follows a full turn instead of the shortest path for Rz(2π)', () => {
    // Rz(2π) = −I: the shortest path would not move the Bloch vector, the angle path does.
    const half = gatePowerMatrix('RZ', [2 * PI], 0.5)
    expect(matricesApproxEqual(half, g('RZ', PI))).toBe(true)
  })
})

describe('operations raised to a power', () => {
  it('SWAPᵗ: t = 1 is SWAP and √SWAP·√SWAP = SWAP', () => {
    const start = basisState(3, 0b011)
    applyMatrix(start, gateMatrix('H'), 2)
    applyMatrix(start, gateMatrix('RY', [0.7]), 0)

    const full = cloneState(start)
    applyOperationPower(full, { kind: 'swap', targets: [0, 2], controls: [1] }, 1)
    const expected = cloneState(start)
    applySwap(expected, 0, 2, [1])
    expect(fidelity(full, expected)).toBeCloseTo(1, 12)

    const twice = cloneState(start)
    for (let k = 0; k < 2; k++) {
      applyOperationPower(twice, { kind: 'swap', targets: [0, 2], controls: [1] }, 0.5)
    }
    expect(fidelity(twice, expected)).toBeCloseTo(1, 12)
  })

  it('√SWAP entangles |01⟩ into (1+i)/2|01⟩ + (1−i)/2|10⟩', () => {
    const state = basisState(2, 0b01)
    applySwapSubspace(state, matrixPower(g('X'), 0.5), 0, 1)
    // index 0b10 is the first basis vector (a=0, b=1)
    expect(state.amplitudes[2 * 0b10]).toBeCloseTo(0.5, 12)
    expect(state.amplitudes[2 * 0b10 + 1]).toBeCloseTo(-0.5, 12)
    expect(state.amplitudes[2 * 0b01]).toBeCloseTo(0.5, 12)
    expect(state.amplitudes[2 * 0b01 + 1]).toBeCloseTo(0.5, 12)
  })

  it('interpolateColumn: t = 0 is the start, t = 1 is the column, the input is untouched', () => {
    const random = testRandom(21)
    const column: Operation[] = [
      { kind: 'gate', gate: 'H', target: 0 },
      { kind: 'gate', gate: 'X', target: 2, controls: [1] },
      { kind: 'gate', gate: 'U', target: 3, params: [0.4, 1.1, -2] },
    ]
    const before = zeroState(4)
    applyMatrix(before, randomUnitary(random), 1)
    applyMatrix(before, randomUnitary(random), 3)
    const snapshot = cloneState(before)

    const after = cloneState(before)
    for (const op of column) applyOperation(after, op, createRandom(0))

    expect(fidelity(interpolateColumn(before, column, 0), before)).toBeCloseTo(1, 12)
    expect(fidelity(interpolateColumn(before, column, 1), after)).toBeCloseTo(1, 12)
    expect(Array.from(before.amplitudes)).toEqual(Array.from(snapshot.amplitudes))
  })

  it('interpolateColumn skips measurements', () => {
    const before = zeroState(1)
    applyMatrix(before, gateMatrix('H'), 0)
    const mid = interpolateColumn(before, [{ kind: 'measure', target: 0 }], 0.5)
    expect(fidelity(mid, before)).toBeCloseTo(1, 12)
  })
})
