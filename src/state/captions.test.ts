import { describe, expect, it } from 'vitest'
import type { Circuit, Operation } from '../core/circuit'
import { summarize } from '../test/summarize'
import { captionFor } from './captions'

const gate = (g: 'H' | 'X' | 'Z' | 'I', target: number): Operation => ({
  kind: 'gate',
  gate: g,
  target,
})
const cnot: Operation = { kind: 'gate', gate: 'X', target: 1, controls: [0] }

function effects(circuit: Circuit) {
  const result = summarize(circuit)
  return circuit.columns.map((_, k) => {
    const caption = captionFor(circuit, result, k + 1)
    return caption.type === 'step' ? caption.effect : caption
  })
}

describe('step captions', () => {
  it('describes the initial state and empty steps', () => {
    const circuit: Circuit = { numQubits: 1, columns: [[], [gate('H', 0)]] }
    const result = summarize(circuit)
    expect(captionFor(circuit, result, 0)).toEqual({ type: 'initial' })
    expect(captionFor(circuit, result, 1)).toEqual({ type: 'empty' })
    expect(captionFor(circuit, result, 2)).toMatchObject({
      type: 'step',
      operations: [gate('H', 0)],
    })
  })

  it('sees superposition, entanglement and its undoing', () => {
    const circuit: Circuit = {
      numQubits: 2,
      columns: [[gate('H', 0)], [cnot], [cnot], [gate('H', 0)]],
    }
    expect(effects(circuit)).toEqual([
      { type: 'superposition', qubits: [0] },
      { type: 'entangled', qubits: [1, 0] },
      { type: 'disentangled', qubits: [1, 0] },
      { type: 'definite', qubits: [0], values: [0] },
    ])
  })

  it('tells a pure phase change from no change at all', () => {
    const circuit: Circuit = {
      numQubits: 1,
      columns: [[gate('Z', 0)], [gate('H', 0)], [gate('Z', 0)], [gate('I', 0)]],
    }
    expect(effects(circuit)).toEqual([
      // Z on |0⟩ only adds a global phase.
      { type: 'unchanged' },
      { type: 'superposition', qubits: [0] },
      // Z on |+⟩ gives |−⟩: same probabilities, different phase.
      { type: 'phase' },
      { type: 'unchanged' },
    ])
  })

  it('notices a phase change on an entangled qubit', () => {
    // Bell pair, then Z on q1: (|00⟩ − |11⟩)/√2. Both Bloch vectors stay zero.
    const circuit: Circuit = {
      numQubits: 2,
      columns: [
        [gate('H', 0)],
        [{ kind: 'gate', gate: 'X', target: 1, controls: [0] }],
        [gate('Z', 1)],
      ],
    }
    expect(effects(circuit)[2]).toEqual({ type: 'phase' })
  })

  it('reports flips, probability changes and measurements', () => {
    const ry: Operation = { kind: 'gate', gate: 'RY', target: 0, params: [Math.PI / 3] }
    const circuit: Circuit = {
      numQubits: 1,
      columns: [[gate('X', 0)], [gate('H', 0)], [ry], [{ kind: 'measure', target: 0 }]],
    }
    const [flip, spread, rotate, measured] = effects(circuit)
    expect(flip).toEqual({ type: 'definite', qubits: [0], values: [1] })
    expect(spread).toEqual({ type: 'superposition', qubits: [0] })
    expect(rotate).toEqual({ type: 'probabilities' })
    expect(measured).toMatchObject({ type: 'measured', results: [{ qubit: 0, column: 3 }] })
  })
})
