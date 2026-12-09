import { describe, expect, it } from 'vitest'
import type { Circuit, Operation } from '../core/circuit'
import { nudgeOperation } from './circuit-edit'
import { keyCommand } from './keyboard'

const h = (target: number): Operation => ({ kind: 'gate', gate: 'H', target })
const x = (target: number): Operation => ({ kind: 'gate', gate: 'X', target })
const cnot: Operation = { kind: 'gate', gate: 'X', target: 1, controls: [0] }
const bell: Circuit = { numQubits: 2, columns: [[h(0)], [cnot]] }
const at = (column: number, qubit: number) => ({ column, qubit })

describe('nudging an operation', () => {
  it('joins the neighbouring column when there is room and drops the emptied one', () => {
    const circuit: Circuit = { numQubits: 2, columns: [[h(0)], [x(1)]] }
    expect(nudgeOperation(circuit, { column: 1, index: 0 }, -1)).toEqual({
      circuit: { numQubits: 2, columns: [[h(0), x(1)]] },
      column: 0,
    })
  })

  it('jumps past a blocking neighbour in both directions', () => {
    const circuit: Circuit = { numQubits: 1, columns: [[h(0)], [x(0)]] }
    expect(nudgeOperation(circuit, { column: 0, index: 0 }, 1)).toEqual({
      circuit: { numQubits: 1, columns: [[x(0)], [h(0)]] },
      column: 1,
    })
    expect(nudgeOperation(circuit, { column: 1, index: 0 }, -1)).toEqual({
      circuit: { numQubits: 1, columns: [[x(0)], [h(0)]] },
      column: 0,
    })
  })

  it('keeps a source column that still holds other gates', () => {
    const circuit: Circuit = { numQubits: 2, columns: [[h(0), x(1)]] }
    expect(nudgeOperation(circuit, { column: 0, index: 0 }, 1)).toEqual({
      circuit: { numQubits: 2, columns: [[x(1)], [h(0)]] },
      column: 1,
    })
  })

  it('stops at the left edge', () => {
    expect(nudgeOperation(bell, { column: 0, index: 0 }, -1)).toBeNull()
    expect(nudgeOperation(bell, { column: 5, index: 0 }, 1)).toBeNull()
  })
})

describe('keyboard commands', () => {
  it('moves the cursor with arrows, Home and End', () => {
    expect(keyCommand(bell, at(1, 0), { key: 'ArrowRight' })).toEqual({
      type: 'cursor',
      cursor: at(2, 0),
    })
    expect(keyCommand(bell, at(1, 1), { key: 'ArrowUp' })).toEqual({
      type: 'cursor',
      cursor: at(1, 0),
    })
    expect(keyCommand(bell, at(1, 1), { key: 'Home' })).toEqual({
      type: 'cursor',
      cursor: at(0, 1),
    })
    expect(keyCommand(bell, at(0, 1), { key: 'End' })).toEqual({ type: 'cursor', cursor: at(2, 1) })
  })

  it('inserts gates by shortcut', () => {
    const command = keyCommand(bell, at(0, 1), { key: 'x' })
    expect(command).toMatchObject({ type: 'edit', action: 'insert', item: 'X' })
    expect(command.type === 'edit' && command.circuit?.columns[0]).toEqual([h(0), x(1)])
    const rx = keyCommand(bell, at(2, 0), { key: 'X', shiftKey: true })
    expect(rx).toMatchObject({ type: 'edit', item: 'RX' })
    expect(keyCommand(bell, at(0, 0), { key: 'q' })).toEqual({ type: 'none' })
    expect(keyCommand(bell, at(0, 0), { key: 'h', ctrlKey: true })).toEqual({ type: 'none' })
  })

  it('removes a gate, or just the control under the cursor', () => {
    const control = keyCommand(bell, at(1, 0), { key: 'Delete' })
    expect(control.type === 'edit' && control.circuit?.columns[1]).toEqual([x(1)])
    const gate = keyCommand(bell, at(1, 1), { key: 'Backspace' })
    expect(gate.type === 'edit' && gate.circuit?.columns).toEqual([[h(0)]])
    expect(keyCommand(bell, at(0, 1), { key: 'Delete' })).toMatchObject({ circuit: null })
  })

  it('inserts and deletes steps', () => {
    const inserted = keyCommand(bell, at(1, 0), { key: 'Insert' })
    expect(inserted.type === 'edit' && inserted.circuit?.columns).toEqual([[h(0)], [], [cnot]])
    const deleted = keyCommand(bell, at(0, 0), { key: 'Delete', shiftKey: true })
    expect(deleted.type === 'edit' && deleted.circuit?.columns).toEqual([[cnot]])
  })

  it('moves gates and controls with Alt+arrows', () => {
    const right = keyCommand(bell, at(0, 0), { key: 'ArrowRight', altKey: true })
    expect(right).toMatchObject({ action: 'move', cursor: at(1, 0) })
    expect(right.type === 'edit' && right.circuit?.columns).toEqual([[cnot], [h(0)]])

    const down = keyCommand({ numQubits: 2, columns: [[h(0)]] }, at(0, 0), {
      key: 'ArrowDown',
      altKey: true,
    })
    expect(down.type === 'edit' && down.circuit?.columns).toEqual([[h(1)]])

    const three: Circuit = { numQubits: 3, columns: [[cnot]] }
    const controlDown = keyCommand(three, at(0, 0), { key: 'ArrowDown', altKey: true })
    // The control cannot move onto its own target.
    expect(controlDown).toMatchObject({ circuit: null })
    const targetDown = keyCommand(three, at(0, 1), { key: 'ArrowDown', altKey: true })
    expect(targetDown.type === 'edit' && targetDown.circuit?.columns).toEqual([
      [{ kind: 'gate', gate: 'X', target: 2, controls: [1] }],
    ])
    expect(keyCommand(bell, at(4, 0), { key: 'ArrowLeft', altKey: true })).toMatchObject({
      circuit: null,
    })
  })

  it('opens the angle editor only for parametric gates', () => {
    const rotation: Circuit = {
      numQubits: 1,
      columns: [[{ kind: 'gate', gate: 'RY', target: 0, params: [1] }]],
    }
    expect(keyCommand(rotation, at(0, 0), { key: 'Enter' })).toEqual({ type: 'edit-params' })
    expect(keyCommand(bell, at(0, 0), { key: 'Enter' })).toEqual({ type: 'none' })
  })
})
