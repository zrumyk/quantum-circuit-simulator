import { describe, expect, it } from 'vitest'
import { type Circuit, emptyCircuit, type Operation, validateCircuit } from '../core/circuit'
import { createRandom } from '../core/random'
import {
  addControl,
  addQubit,
  clearCircuit,
  deleteColumn,
  EDITOR_MAX_QUBITS,
  fits,
  insertColumn,
  moveOperation,
  moveOperationQubit,
  placeOperation,
  removeControl,
  removeOperation,
  removeQubit,
  setParams,
  span,
  trimTrailing,
} from './circuit-edit'

const h = (target: number): Operation => ({ kind: 'gate', gate: 'H', target })
const cnot = (control: number, target: number): Operation => ({
  kind: 'gate',
  gate: 'X',
  target,
  controls: [control],
})

const bell: Circuit = { numQubits: 3, columns: [[h(0)], [cnot(0, 1)]] }

/** Editor invariant: valid for the core, and no vertical overlap inside a column. */
function assertEditorValid(circuit: Circuit) {
  expect(validateCircuit(circuit)).toEqual([])
  for (const column of circuit.columns) {
    column.forEach((op, k) => {
      expect(fits(column, op, circuit.numQubits, k)).toBe(true)
    })
  }
  expect(circuit.columns.at(-1)?.length ?? 1).toBeGreaterThan(0)
}

describe('circuit editing', () => {
  it('measures the span of an operation', () => {
    expect(span(cnot(2, 0))).toEqual([0, 2])
    expect(span({ kind: 'swap', targets: [3, 1], controls: [0] })).toEqual([0, 3])
  })

  it('places a gate into a free cell of an existing column', () => {
    const next = placeOperation(bell, 0, h(2))
    expect(next?.columns[0]).toEqual([h(0), h(2)])
  })

  it('inserts a new column when the cell is taken or crossed', () => {
    const taken = placeOperation(bell, 0, h(0))
    expect(taken?.columns).toEqual([[h(0)], [h(0)], [cnot(0, 1)]])
    // q2 is free in column 1 and outside the span of the CNOT 0→1.
    expect(placeOperation(bell, 1, h(2))?.columns[1]).toEqual([cnot(0, 1), h(2)])
    // A CNOT 0→2 in column 0 would cross the H on q1: new column.
    const crossing = placeOperation({ numQubits: 3, columns: [[h(1)]] }, 0, cnot(0, 2))
    expect(crossing?.columns).toEqual([[cnot(0, 2)], [h(1)]])
  })

  it('pads with empty columns when placing past the end', () => {
    const next = placeOperation(bell, 4, h(1))
    expect(next?.columns).toEqual([[h(0)], [cnot(0, 1)], [], [], [h(1)]])
  })

  it('rejects operations outside the register', () => {
    expect(placeOperation(bell, 0, h(3))).toBeNull()
    expect(placeOperation(bell, -1, h(0))).toBeNull()
    expect(placeOperation(bell, 0, cnot(1, 1))).toBeNull()
  })

  it('removes an operation and trims empty columns at the end', () => {
    expect(removeOperation(bell, { column: 1, index: 0 })?.columns).toEqual([[h(0)]])
    expect(removeOperation(bell, { column: 0, index: 0 })?.columns).toEqual([[], [cnot(0, 1)]])
    expect(removeOperation(bell, { column: 5, index: 0 })).toBeNull()
    expect(trimTrailing({ numQubits: 1, columns: [[h(0)], [], []] }).columns).toEqual([[h(0)]])
  })

  it('moves an operation within its column and across columns', () => {
    expect(moveOperation(bell, { column: 0, index: 0 }, 0, 2)?.columns[0]).toEqual([h(2)])
    expect(moveOperation(bell, { column: 1, index: 0 }, 1, 1)?.columns[1]).toEqual([cnot(1, 2)])
    // To a later column, keeping the emptied source column in place.
    expect(moveOperation(bell, { column: 0, index: 0 }, 3, 0)?.columns).toEqual([
      [],
      [cnot(0, 1)],
      [],
      [h(0)],
    ])
    // Out of the register.
    expect(moveOperation(bell, { column: 1, index: 0 }, 1, 2)).toBeNull()
    // Not moved at all.
    expect(moveOperation(bell, { column: 0, index: 0 }, 0, 0)).toBeNull()
  })

  it('adds a control to the nearest gate that has room', () => {
    const circuit: Circuit = { numQubits: 4, columns: [[h(0), h(3)]] }
    // q1 is nearest to H on q0; extending it to q1 overlaps nothing.
    expect(addControl(circuit, 0, 1)?.columns[0]).toEqual([
      { kind: 'gate', gate: 'H', target: 0, controls: [1] },
      h(3),
    ])
    // q2 is nearest to H on q3.
    expect(addControl(circuit, 0, 2)?.columns[0]).toEqual([
      h(0),
      { kind: 'gate', gate: 'H', target: 3, controls: [2] },
    ])
    // No gate in the column, an occupied cell, or only a measurement: nothing to control.
    expect(addControl(circuit, 1, 1)).toBeNull()
    expect(addControl(circuit, 0, 0)).toBeNull()
    expect(addControl({ numQubits: 2, columns: [[{ kind: 'measure', target: 0 }]] }, 0, 1)).toBe(
      null,
    )
  })

  it('refuses a control whose connector would cross another gate', () => {
    const circuit: Circuit = { numQubits: 3, columns: [[h(0), h(1)]] }
    // H on q1 can take a control on q2; H on q0 cannot reach q2 without crossing q1.
    expect(addControl(circuit, 0, 2)?.columns[0]).toEqual([
      h(0),
      { kind: 'gate', gate: 'H', target: 1, controls: [2] },
    ])
    const blocked: Circuit = { numQubits: 3, columns: [[h(0), { kind: 'measure', target: 1 }]] }
    expect(addControl(blocked, 0, 2)).toBeNull()
  })

  it('removes and moves controls and swap ends', () => {
    expect(removeControl(bell, { column: 1, index: 0 }, 0)?.columns[1]).toEqual([
      { kind: 'gate', gate: 'X', target: 1 },
    ])
    expect(removeControl(bell, { column: 1, index: 0 }, 1)).toBeNull()
    expect(moveOperationQubit(bell, { column: 1, index: 0 }, 0, 2)?.columns[1]).toEqual([
      cnot(2, 1),
    ])
    // The target moves with the whole operation, not on its own.
    expect(moveOperationQubit(bell, { column: 1, index: 0 }, 1, 2)).toBeNull()
    // Onto another qubit of the same operation.
    expect(moveOperationQubit(bell, { column: 1, index: 0 }, 0, 1)).toBeNull()

    const swap: Circuit = { numQubits: 3, columns: [[{ kind: 'swap', targets: [0, 1] }]] }
    expect(moveOperationQubit(swap, { column: 0, index: 0 }, 1, 2)?.columns[0]).toEqual([
      { kind: 'swap', targets: [0, 2] },
    ])
  })

  it('sets rotation angles', () => {
    const circuit: Circuit = {
      numQubits: 1,
      columns: [[{ kind: 'gate', gate: 'RX', target: 0, params: [1] }]],
    }
    expect(setParams(circuit, { column: 0, index: 0 }, [Math.PI])?.columns[0]).toEqual([
      { kind: 'gate', gate: 'RX', target: 0, params: [Math.PI] },
    ])
    expect(setParams(circuit, { column: 0, index: 0 }, [Number.NaN])).toBeNull()
    expect(setParams(circuit, { column: 0, index: 0 }, [1, 2])).toBeNull()
    expect(setParams(bell, { column: 0, index: 0 }, [1])).toBeNull()
  })

  it('inserts and deletes columns', () => {
    expect(insertColumn(bell, 1)?.columns).toEqual([[h(0)], [], [cnot(0, 1)]])
    expect(insertColumn(bell, 9)).toBeNull()
    expect(deleteColumn(bell, 0)?.columns).toEqual([[cnot(0, 1)]])
    expect(deleteColumn(bell, 2)).toBeNull()
  })

  it('adds qubits up to the editor limit', () => {
    expect(addQubit(bell)?.numQubits).toBe(4)
    expect(addQubit(emptyCircuit(EDITOR_MAX_QUBITS))).toBeNull()
  })

  it('removes a qubit with its gates and renumbers the rest', () => {
    const circuit: Circuit = {
      numQubits: 3,
      columns: [[h(0), h(2)], [cnot(0, 2)], [cnot(2, 1)]],
    }
    expect(removeQubit(circuit, 0)?.columns).toEqual([
      [h(1)],
      [{ kind: 'gate', gate: 'X', target: 1 }],
      [cnot(1, 0)],
    ])
    expect(removeQubit(circuit, 1)?.columns).toEqual([[h(0), h(1)], [cnot(0, 1)]])
    expect(removeQubit(emptyCircuit(1), 0)).toBeNull()
    expect(removeQubit(circuit, 3)).toBeNull()
  })

  it('clears the circuit but keeps its qubits', () => {
    expect(clearCircuit(bell)).toEqual({ numQubits: 3, columns: [] })
    expect(clearCircuit(emptyCircuit(2))).toBeNull()
  })

  it('keeps every circuit valid under random edits', () => {
    const random = createRandom(7)
    const pick = (n: number) => Math.floor(random() * n)
    let circuit: Circuit = emptyCircuit(4)
    let applied = 0
    for (let step = 0; step < 600; step++) {
      const columns = circuit.columns.length
      const q = pick(circuit.numQubits)
      const c = pick(columns + 2)
      const ref = { column: pick(Math.max(1, columns)), index: pick(3) }
      const candidates: (Circuit | null)[] = [
        placeOperation(circuit, c, h(q)),
        placeOperation(circuit, c, cnot(q, pick(circuit.numQubits))),
        addControl(circuit, c, q),
        moveOperation(circuit, ref, c, pick(3) - 1),
        moveOperationQubit(circuit, ref, q, pick(circuit.numQubits)),
        removeOperation(circuit, ref),
        deleteColumn(circuit, c),
        insertColumn(circuit, c),
        removeQubit(circuit, q),
        addQubit(circuit),
      ]
      const next = candidates[pick(candidates.length)]
      if (next) {
        assertEditorValid(next)
        circuit = next
        applied++
      }
    }
    expect(applied).toBeGreaterThan(200)
  })
})
