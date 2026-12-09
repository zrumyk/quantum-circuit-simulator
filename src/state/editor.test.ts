import { beforeEach, describe, expect, it } from 'vitest'
import { emptyCircuit, serializeCircuit } from '../core/circuit'
import { placeOperation } from './circuit-edit'
import { CIRCUIT_STORAGE_KEY, HISTORY_LIMIT, restoreCircuit, useEditor } from './editor'
import { DEMOS } from './workspace'

const DEFAULT_QUBITS = 3

const reset = () =>
  useEditor.setState({
    circuit: emptyCircuit(DEFAULT_QUBITS),
    past: [],
    future: [],
    cursor: { column: 0, qubit: 0 },
  })

const addH = (column: number, target: number) =>
  useEditor.getState().edit((c) => placeOperation(c, column, { kind: 'gate', gate: 'H', target }))

describe('editor store', () => {
  beforeEach(() => {
    localStorage.clear()
    reset()
  })

  it('applies edits and ignores impossible ones', () => {
    expect(addH(0, 0)).toBe(true)
    expect(useEditor.getState().circuit.columns).toHaveLength(1)
    expect(addH(0, 99)).toBe(false)
    expect(useEditor.getState().past).toHaveLength(1)
  })

  it('undoes and redoes', () => {
    addH(0, 0)
    addH(1, 1)
    const { undo, redo } = useEditor.getState()
    undo()
    expect(useEditor.getState().circuit.columns).toHaveLength(1)
    undo()
    expect(useEditor.getState().circuit.columns).toHaveLength(0)
    undo()
    expect(useEditor.getState().circuit.columns).toHaveLength(0)
    redo()
    redo()
    expect(useEditor.getState().circuit.columns).toHaveLength(2)
    redo()
    expect(useEditor.getState().future).toHaveLength(0)
  })

  it('drops the redo stack after a new edit', () => {
    addH(0, 0)
    useEditor.getState().undo()
    addH(0, 1)
    expect(useEditor.getState().future).toHaveLength(0)
  })

  it('makes loading a circuit undoable', () => {
    addH(0, 0)
    useEditor.getState().load(emptyCircuit(5))
    expect(useEditor.getState().circuit.numQubits).toBe(5)
    useEditor.getState().undo()
    expect(useEditor.getState().circuit.numQubits).toBe(DEFAULT_QUBITS)
  })

  it('limits the history', () => {
    for (let k = 0; k < HISTORY_LIMIT + 20; k++) addH(k, 0)
    expect(useEditor.getState().past).toHaveLength(HISTORY_LIMIT)
  })

  it('keeps the cursor inside the grid', () => {
    const { setCursor, load } = useEditor.getState()
    setCursor({ column: 7, qubit: 9 })
    expect(useEditor.getState().cursor).toEqual({ column: 0, qubit: DEFAULT_QUBITS - 1 })
    addH(0, 0)
    setCursor({ column: 1, qubit: 2 })
    load(emptyCircuit(1))
    expect(useEditor.getState().cursor).toEqual({ column: 0, qubit: 0 })
  })

  it('keeps the circuit in localStorage and restores it', async () => {
    addH(0, 0)
    const stored = JSON.parse(localStorage.getItem(CIRCUIT_STORAGE_KEY) ?? '{}')
    expect(stored.state.circuit).toBe(serializeCircuit(useEditor.getState().circuit))

    localStorage.setItem(
      CIRCUIT_STORAGE_KEY,
      JSON.stringify({ state: { circuit: serializeCircuit(DEMOS.ghz) }, version: 1 }),
    )
    await useEditor.persist.rehydrate()
    expect(useEditor.getState().circuit).toEqual(DEMOS.ghz)
  })

  it('ignores stored circuits it cannot edit', () => {
    expect(restoreCircuit(serializeCircuit(DEMOS.bell))).toEqual(DEMOS.bell)
    expect(restoreCircuit(undefined)).toBeUndefined()
    expect(restoreCircuit('{"format":"other"}')).toBeUndefined()
    expect(restoreCircuit(serializeCircuit(emptyCircuit(21)))).toBeUndefined()
    // Valid for the engine but overlapping in one column, which the editor does not allow.
    const overlapping = {
      numQubits: 3,
      columns: [
        [
          { kind: 'gate', gate: 'X', target: 2, controls: [0] },
          { kind: 'gate', gate: 'H', target: 1 },
        ],
      ],
    } as const
    expect(restoreCircuit(serializeCircuit(overlapping))).toBeUndefined()
  })
})
