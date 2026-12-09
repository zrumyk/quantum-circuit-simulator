import { describe, expect, it } from 'vitest'
import type { Circuit } from './circuit'
import {
  canSampleAtEnd,
  countArrays,
  projectOutcome,
  readoutQubits,
  withoutMeasurements,
} from './shots'

const bell: Circuit = {
  numQubits: 3,
  columns: [
    [{ kind: 'gate', gate: 'H', target: 0 }],
    [{ kind: 'gate', gate: 'X', target: 1, controls: [0] }],
    [{ kind: 'measure', target: 1 }],
    [{ kind: 'measure', target: 0 }],
  ],
}

describe('shots helpers', () => {
  it('reads out the measured qubits, or all of them when none is measured', () => {
    expect(readoutQubits(bell)).toEqual([0, 1])
    expect(readoutQubits({ numQubits: 2, columns: [] })).toEqual([0, 1])
  })

  it('samples at the end only when nothing touches a qubit after its measurement', () => {
    expect(canSampleAtEnd(bell)).toBe(true)
    const reused: Circuit = {
      numQubits: 2,
      columns: [
        [{ kind: 'measure', target: 0 }],
        [{ kind: 'gate', gate: 'X', target: 1, controls: [0] }],
      ],
    }
    expect(canSampleAtEnd(reused)).toBe(false)
    const sameColumn: Circuit = {
      numQubits: 2,
      columns: [
        [
          { kind: 'measure', target: 0 },
          { kind: 'gate', gate: 'H', target: 1 },
        ],
      ],
    }
    expect(canSampleAtEnd(sameColumn)).toBe(true)
  })

  it('removes measurements and keeps the columns', () => {
    const plain = withoutMeasurements(bell)
    expect(plain.columns).toHaveLength(4)
    expect(plain.columns.flat().some((op) => op.kind === 'measure')).toBe(false)
  })

  it('projects a basis state onto the read-out bits', () => {
    // |q2 q1 q0⟩ = |101⟩ → bits of q0 and q2: 0b11; of q1 alone: 0.
    expect(projectOutcome(0b101, [0, 2])).toBe(0b11)
    expect(projectOutcome(0b101, [1])).toBe(0)
    expect(projectOutcome(0b100, [2, 0])).toBe(0b01)
  })

  it('sorts counts by outcome', () => {
    const { outcomes, counts } = countArrays(
      new Map([
        [3, 5],
        [0, 7],
      ]),
    )
    expect(Array.from(outcomes)).toEqual([0, 3])
    expect(Array.from(counts)).toEqual([7, 5])
  })
})
