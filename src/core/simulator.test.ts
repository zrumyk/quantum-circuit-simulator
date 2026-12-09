import { describe, expect, it } from 'vitest'
import type { Circuit } from './circuit'
import { runCircuit } from './simulator'
import { basisState, fidelity, fromAmplitudes, probabilities } from './state-vector'
import { complex } from './complex'

const ghz3: Circuit = {
  numQubits: 3,
  columns: [
    [{ kind: 'gate', gate: 'H', target: 0 }],
    [{ kind: 'gate', gate: 'X', target: 1, controls: [0] }],
    [{ kind: 'gate', gate: 'X', target: 2, controls: [1] }],
  ],
}

describe('runCircuit', () => {
  it('prepares a GHZ state and keeps a snapshot per column', () => {
    const result = runCircuit(ghz3, { snapshots: true, seed: 1 })
    const ghz = fromAmplitudes(
      Array.from({ length: 8 }, (_, i) => complex(i === 0 || i === 7 ? Math.SQRT1_2 : 0)),
    )
    expect(fidelity(result.state, ghz)).toBeCloseTo(1, 12)
    expect(result.snapshots).toHaveLength(4)
    expect(Array.from(probabilities(result.snapshots[0]))).toEqual([1, 0, 0, 0, 0, 0, 0, 0])
    expect(probabilities(result.snapshots[1])[1]).toBeCloseTo(0.5, 12)
    // snapshots are copies, not views of the live state
    expect(result.snapshots[3]).not.toBe(result.state)
    expect(result.measurements).toEqual([])
    expect(result.seed).toBe(1)
  })

  it('calls onColumn for the initial state and every column', () => {
    const seen: number[] = []
    runCircuit(ghz3, { onColumn: (column) => seen.push(column) })
    expect(seen).toEqual([-1, 0, 1, 2])
  })

  it('records correlated measurements and is reproducible for a seed', () => {
    const circuit: Circuit = {
      ...ghz3,
      columns: [
        ...ghz3.columns,
        [
          { kind: 'measure', target: 0 },
          { kind: 'measure', target: 1 },
          { kind: 'measure', target: 2 },
        ],
      ],
    }
    const outcomes = new Set<string>()
    for (let seed = 0; seed < 30; seed++) {
      const a = runCircuit(circuit, { seed })
      const b = runCircuit(circuit, { seed })
      expect(b.measurements).toEqual(a.measurements)
      const bits = a.measurements.map((m) => m.outcome).join('')
      expect(['000', '111']).toContain(bits)
      expect(a.measurements.map((m) => m.column)).toEqual([3, 3, 3])
      outcomes.add(bits)
    }
    expect(outcomes.size).toBe(2)
  })

  it('starts from a given state without modifying it', () => {
    const initial = basisState(2, 0b01)
    const circuit: Circuit = { numQubits: 2, columns: [[{ kind: 'swap', targets: [0, 1] }]] }
    const { state } = runCircuit(circuit, { initialState: initial })
    expect(probabilities(state)[0b10]).toBe(1)
    expect(probabilities(initial)[0b01]).toBe(1)
    expect(() => runCircuit(circuit, { initialState: basisState(3, 0) })).toThrow(RangeError)
  })

  it('rejects invalid circuits before running', () => {
    expect(() =>
      runCircuit({ numQubits: 1, columns: [[{ kind: 'gate', gate: 'X', target: 1 }]] }),
    ).toThrow(RangeError)
  })

  it('applies parametric gates (Ry(π) |0⟩ = |1⟩)', () => {
    const { state } = runCircuit({
      numQubits: 1,
      columns: [[{ kind: 'gate', gate: 'RY', target: 0, params: [Math.PI] }]],
    })
    expect(probabilities(state)[1]).toBeCloseTo(1, 12)
  })
})
