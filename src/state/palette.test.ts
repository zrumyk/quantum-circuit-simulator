import { describe, expect, it } from 'vitest'
import type { Circuit } from '../core/circuit'
import { GATES } from '../core/gates'
import {
  applyDrop,
  insertItem,
  instantiate,
  itemForShortcut,
  PALETTE_GROUPS,
  SHORTCUTS,
  templateOf,
} from './palette'

const bell: Circuit = {
  numQubits: 3,
  columns: [
    [{ kind: 'gate', gate: 'H', target: 0 }],
    [{ kind: 'gate', gate: 'X', target: 1, controls: [0] }],
  ],
}
const cell = (column: number, qubit: number) => ({ type: 'cell', cell: { column, qubit } }) as const

describe('palette', () => {
  it('lists every item once, with parameters matching the gate', () => {
    const items = PALETTE_GROUPS.flatMap((g) => g.items)
    expect(new Set(items).size).toBe(items.length)
    const gates = items.map(templateOf).filter((op) => op?.kind === 'gate')
    expect(gates.length).toBeGreaterThan(10)
    for (const gate of gates) {
      expect(gate.params ?? []).toHaveLength(GATES[gate.gate].params.length)
    }
  })

  it('has unique shortcuts', () => {
    const keys = Object.values(SHORTCUTS)
    expect(new Set(keys).size).toBe(keys.length)
    expect(itemForShortcut('h')).toBe('H')
    expect(itemForShortcut('X')).toBe('RX')
    expect(itemForShortcut('q')).toBeUndefined()
  })

  it('anchors multi-qubit templates inside the register', () => {
    expect(instantiate('cnot', 0, 3)).toEqual({ kind: 'gate', gate: 'X', target: 1, controls: [0] })
    expect(instantiate('cnot', 2, 3)).toEqual({ kind: 'gate', gate: 'X', target: 2, controls: [1] })
    expect(instantiate('toffoli', 1, 3)).toEqual({
      kind: 'gate',
      gate: 'X',
      target: 2,
      controls: [0, 1],
    })
    expect(instantiate('toffoli', 0, 2)).toBeNull()
    expect(instantiate('control', 0, 2)).toBeNull()
  })

  it('inserts gates and controls at a cell', () => {
    expect(insertItem(bell, 'Z', { column: 0, qubit: 2 })?.columns[0]).toHaveLength(2)
    expect(insertItem(bell, 'control', { column: 0, qubit: 1 })?.columns[0]).toEqual([
      { kind: 'gate', gate: 'H', target: 0, controls: [1] },
    ])
    expect(insertItem(bell, 'control', { column: 3, qubit: 1 })).toBeNull()
  })

  it('drops palette items only on cells', () => {
    expect(applyDrop(bell, { type: 'palette', item: 'H' }, cell(2, 2))?.columns).toHaveLength(3)
    expect(applyDrop(bell, { type: 'palette', item: 'H' }, { type: 'remove' })).toBeNull()
  })

  it('moves a control dot within its column and the whole gate elsewhere', () => {
    const control = { type: 'operation', ref: { column: 1, index: 0 }, qubit: 0 } as const
    expect(applyDrop(bell, control, cell(1, 2))?.columns[1]).toEqual([
      { kind: 'gate', gate: 'X', target: 1, controls: [2] },
    ])
    expect(applyDrop(bell, control, cell(2, 1))?.columns).toEqual([
      [{ kind: 'gate', gate: 'H', target: 0 }],
      [],
      [{ kind: 'gate', gate: 'X', target: 2, controls: [1] }],
    ])
    const target = { type: 'operation', ref: { column: 1, index: 0 }, qubit: 1 } as const
    expect(applyDrop(bell, target, cell(1, 2))?.columns[1]).toEqual([
      { kind: 'gate', gate: 'X', target: 2, controls: [1] },
    ])
  })

  it('removes a control or a whole operation when dropped off the circuit', () => {
    const control = { type: 'operation', ref: { column: 1, index: 0 }, qubit: 0 } as const
    expect(applyDrop(bell, control, { type: 'remove' })?.columns[1]).toEqual([
      { kind: 'gate', gate: 'X', target: 1 },
    ])
    const target = { type: 'operation', ref: { column: 1, index: 0 }, qubit: 1 } as const
    expect(applyDrop(bell, target, { type: 'remove' })?.columns).toHaveLength(1)
    const missing = { type: 'operation', ref: { column: 4, index: 0 }, qubit: 0 } as const
    expect(applyDrop(bell, missing, { type: 'remove' })).toBeNull()
  })

  it('moves swap ends separately', () => {
    const circuit: Circuit = { numQubits: 3, columns: [[{ kind: 'swap', targets: [0, 1] }]] }
    const end = { type: 'operation', ref: { column: 0, index: 0 }, qubit: 1 } as const
    expect(applyDrop(circuit, end, cell(0, 2))?.columns[0]).toEqual([
      { kind: 'swap', targets: [0, 2] },
    ])
  })
})
