import type { Circuit, Operation } from '../core/circuit'
import type { GateId } from '../core/gates'
import {
  addControl,
  moveOperation,
  moveOperationQubit,
  type OperationRef,
  placeOperation,
  removeControl,
  removeOperation,
  shiftOperation,
  span,
} from './circuit-edit'
import type { Cell } from './editor'

/**
 * The gate palette: what can be dragged onto the circuit, grouped for display. Each item is a
 * template operation with its top qubit at 0; `control` is special and joins an existing gate.
 */

export type CompositeItemId = 'cnot' | 'cz' | 'swap' | 'toffoli' | 'measure'
export type PaletteItemId = GateId | CompositeItemId | 'control'

const HALF_PI = Math.PI / 2

const TEMPLATES: Readonly<Record<Exclude<PaletteItemId, 'control'>, Operation>> = {
  I: { kind: 'gate', gate: 'I', target: 0 },
  H: { kind: 'gate', gate: 'H', target: 0 },
  X: { kind: 'gate', gate: 'X', target: 0 },
  Y: { kind: 'gate', gate: 'Y', target: 0 },
  Z: { kind: 'gate', gate: 'Z', target: 0 },
  S: { kind: 'gate', gate: 'S', target: 0 },
  Sdg: { kind: 'gate', gate: 'Sdg', target: 0 },
  T: { kind: 'gate', gate: 'T', target: 0 },
  Tdg: { kind: 'gate', gate: 'Tdg', target: 0 },
  SX: { kind: 'gate', gate: 'SX', target: 0 },
  SXdg: { kind: 'gate', gate: 'SXdg', target: 0 },
  RX: { kind: 'gate', gate: 'RX', target: 0, params: [HALF_PI] },
  RY: { kind: 'gate', gate: 'RY', target: 0, params: [HALF_PI] },
  RZ: { kind: 'gate', gate: 'RZ', target: 0, params: [HALF_PI] },
  P: { kind: 'gate', gate: 'P', target: 0, params: [HALF_PI] },
  U: { kind: 'gate', gate: 'U', target: 0, params: [HALF_PI, 0, Math.PI] },
  cnot: { kind: 'gate', gate: 'X', target: 1, controls: [0] },
  cz: { kind: 'gate', gate: 'Z', target: 1, controls: [0] },
  swap: { kind: 'swap', targets: [0, 1] },
  toffoli: { kind: 'gate', gate: 'X', target: 2, controls: [0, 1] },
  measure: { kind: 'measure', target: 0 },
}

export const PALETTE_GROUPS = [
  { id: 'basic', items: ['H', 'X', 'Y', 'Z', 'SX', 'SXdg'] },
  { id: 'phase', items: ['S', 'Sdg', 'T', 'Tdg'] },
  { id: 'rotation', items: ['RX', 'RY', 'RZ', 'P', 'U'] },
  { id: 'multi', items: ['control', 'cnot', 'cz', 'swap', 'toffoli'] },
  { id: 'measurement', items: ['measure'] },
] as const satisfies readonly { id: string; items: readonly PaletteItemId[] }[]

export type PaletteGroupId = (typeof PALETTE_GROUPS)[number]['id']

/** Keyboard shortcuts in the circuit grid (`event.key`; capitals mean Shift). */
export const SHORTCUTS: Readonly<Partial<Record<PaletteItemId, string>>> = {
  H: 'h',
  X: 'x',
  Y: 'y',
  Z: 'z',
  S: 's',
  Sdg: 'S',
  T: 't',
  Tdg: 'T',
  SX: 'v',
  SXdg: 'V',
  RX: 'X',
  RY: 'Y',
  RZ: 'Z',
  P: 'p',
  U: 'u',
  control: 'c',
  cnot: 'n',
  swap: 'w',
  measure: 'm',
}

/** How a shortcut is written for people: "H", "Shift+T". */
export function shortcutLabel(key: string): string {
  return key !== key.toLowerCase() ? `Shift+${key}` : key.toUpperCase()
}

export function itemForShortcut(key: string): PaletteItemId | undefined {
  return (Object.keys(SHORTCUTS) as PaletteItemId[]).find((id) => SHORTCUTS[id] === key)
}

/** The template of an item; `undefined` for the control. */
export function templateOf(item: PaletteItemId): Operation | undefined {
  return item === 'control' ? undefined : TEMPLATES[item]
}

/**
 * The operation an item becomes when dropped on `qubit`: its top qubit goes there, moved up if
 * it would stick out below the register. `null` when the register is too small.
 */
export function instantiate(
  item: PaletteItemId,
  qubit: number,
  numQubits: number,
): Operation | null {
  const template = templateOf(item)
  if (!template) return null
  const height = span(template)[1] + 1
  if (height > numQubits) return null
  return shiftOperation(template, Math.min(qubit, numQubits - height))
}

/** Inserts a palette item at a cell: a new operation, or a control for that column's gate. */
export function insertItem(circuit: Circuit, item: PaletteItemId, cell: Cell): Circuit | null {
  if (item === 'control') return addControl(circuit, cell.column, cell.qubit)
  const op = instantiate(item, cell.qubit, circuit.numQubits)
  return op ? placeOperation(circuit, cell.column, op) : null
}

/** What is being dragged. */
export type DragSource =
  | { readonly type: 'palette'; readonly item: PaletteItemId }
  /** A part of an existing operation, grabbed on wire `qubit`. */
  | { readonly type: 'operation'; readonly ref: OperationRef; readonly qubit: number }

/** Where it is dropped: a grid cell, or anywhere off the circuit (which deletes). */
export type DropTarget =
  { readonly type: 'cell'; readonly cell: Cell } | { readonly type: 'remove' }

function isMovablePart(op: Operation, qubit: number): boolean {
  if (op.kind === 'swap') return op.targets.includes(qubit) || (op.controls ?? []).includes(qubit)
  return op.kind === 'gate' && (op.controls ?? []).includes(qubit)
}

/**
 * The circuit after a drop, or `null` when the drop is not possible.
 *
 * - A palette item is inserted at the cell.
 * - A control dot or swap end dropped in its own column moves to the new wire; anywhere else it
 *   drags the whole operation along, keeping its shape.
 * - Dropped off the circuit, a control dot removes that control; any other part removes the
 *   whole operation.
 */
export function applyDrop(
  circuit: Circuit,
  source: DragSource,
  target: DropTarget,
): Circuit | null {
  if (source.type === 'palette') {
    return target.type === 'cell' ? insertItem(circuit, source.item, target.cell) : null
  }
  const op = circuit.columns[source.ref.column]?.[source.ref.index]
  if (!op) return null
  const isControl = op.kind !== 'measure' && (op.controls ?? []).includes(source.qubit)
  if (target.type === 'remove') {
    return isControl
      ? removeControl(circuit, source.ref, source.qubit)
      : removeOperation(circuit, source.ref)
  }
  const { cell } = target
  if (cell.column === source.ref.column && isMovablePart(op, source.qubit)) {
    return moveOperationQubit(circuit, source.ref, source.qubit, cell.qubit)
  }
  return moveOperation(circuit, source.ref, cell.column, cell.qubit - source.qubit)
}
