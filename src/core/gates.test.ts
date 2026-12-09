import { describe, expect, it } from 'vitest'
import { complex, mul } from './complex'
import {
  adjoint2,
  equalUpToGlobalPhase,
  GATE_IDS,
  GATES,
  gateMatrix,
  isGateId,
  isUnitary,
  type Matrix2,
  matricesApproxEqual,
  multiply2,
} from './gates'

const PI = Math.PI
const m = (id: Parameters<typeof gateMatrix>[0], ...params: number[]) => gateMatrix(id, params)
const times = (a: Matrix2, factor: { re: number; im: number }): Matrix2 =>
  a.map((x) => mul(x, factor)) as unknown as Matrix2

describe('gate catalogue', () => {
  it('has a matrix for every gate and every matrix is unitary', () => {
    for (const id of GATE_IDS) {
      const params = GATES[id].params.map((_, k) => 0.37 + k)
      expect(isUnitary(gateMatrix(id, params)), id).toBe(true)
    }
  })

  it('validates gate ids and parameter counts', () => {
    expect(isGateId('H')).toBe(true)
    expect(isGateId('CNOT')).toBe(false)
    expect(isGateId('toString')).toBe(false)
    expect(() => gateMatrix('RX')).toThrow(RangeError)
    expect(() => gateMatrix('H', [1])).toThrow(RangeError)
    expect(() => gateMatrix('RZ', [Number.NaN])).toThrow(RangeError)
  })
})

describe('textbook gate identities', () => {
  it('HZH = X and HXH = Z', () => {
    expect(matricesApproxEqual(multiply2(multiply2(m('H'), m('Z')), m('H')), m('X'))).toBe(true)
    expect(matricesApproxEqual(multiply2(multiply2(m('H'), m('X')), m('H')), m('Z'))).toBe(true)
  })

  it('T² = S, S² = Z, √X² = X', () => {
    expect(matricesApproxEqual(multiply2(m('T'), m('T')), m('S'))).toBe(true)
    expect(matricesApproxEqual(multiply2(m('S'), m('S')), m('Z'))).toBe(true)
    expect(matricesApproxEqual(multiply2(m('SX'), m('SX')), m('X'))).toBe(true)
  })

  it('daggers are inverses', () => {
    expect(matricesApproxEqual(adjoint2(m('S')), m('Sdg'))).toBe(true)
    expect(matricesApproxEqual(adjoint2(m('T')), m('Tdg'))).toBe(true)
    expect(matricesApproxEqual(adjoint2(m('SX')), m('SXdg'))).toBe(true)
  })

  it('XY = iZ', () => {
    expect(matricesApproxEqual(multiply2(m('X'), m('Y')), times(m('Z'), complex(0, 1)))).toBe(true)
  })

  it('rotations by π are Paulis up to a global phase -i', () => {
    expect(matricesApproxEqual(m('RX', PI), times(m('X'), complex(0, -1)))).toBe(true)
    expect(matricesApproxEqual(m('RY', PI), times(m('Y'), complex(0, -1)))).toBe(true)
    expect(matricesApproxEqual(m('RZ', PI), times(m('Z'), complex(0, -1)))).toBe(true)
  })

  it('P(φ) equals Rz(φ) up to a global phase, and P(π/2) = S', () => {
    expect(equalUpToGlobalPhase(m('P', 0.8), m('RZ', 0.8))).toBe(true)
    expect(matricesApproxEqual(m('P', PI / 2), m('S'))).toBe(true)
    expect(matricesApproxEqual(m('P', PI / 4), m('T'))).toBe(true)
  })

  it('U(θ, φ, λ) covers the other gates', () => {
    expect(matricesApproxEqual(m('U', PI / 2, 0, PI), m('H'))).toBe(true)
    expect(matricesApproxEqual(m('U', PI, 0, PI), m('X'))).toBe(true)
    expect(matricesApproxEqual(m('U', 0, 0, 0.3), m('P', 0.3))).toBe(true)
    expect(matricesApproxEqual(m('U', 0.9, -PI / 2, PI / 2), m('RX', 0.9))).toBe(true)
  })

  it('detects equality up to global phase only when it holds', () => {
    expect(equalUpToGlobalPhase(m('X'), m('X'))).toBe(true)
    expect(equalUpToGlobalPhase(times(m('H'), complex(0, -1)), m('H'))).toBe(true)
    expect(equalUpToGlobalPhase(m('X'), m('Z'))).toBe(false)
    expect(equalUpToGlobalPhase(m('S'), m('Z'))).toBe(false)
  })
})
