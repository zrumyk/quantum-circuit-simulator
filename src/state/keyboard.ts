import type { Circuit } from '../core/circuit'
import {
  deleteColumn,
  insertColumn,
  moveOperation,
  moveOperationQubit,
  nudgeOperation,
  operationAt,
  type OperationRef,
  removeControl,
  removeOperation,
} from './circuit-edit'
import type { Cell } from './editor'
import { insertItem, itemForShortcut, type PaletteItemId } from './palette'

/** The parts of a keyboard event the editor looks at. */
export interface KeyInput {
  readonly key: string
  readonly shiftKey?: boolean
  readonly altKey?: boolean
  readonly ctrlKey?: boolean
  readonly metaKey?: boolean
}

/** What a key press in the circuit grid does. */
export type KeyCommand =
  | { readonly type: 'cursor'; readonly cursor: Cell }
  | {
      readonly type: 'edit'
      readonly action: 'insert' | 'remove' | 'move' | 'column'
      /** `null`: the edit is not possible here. */
      readonly circuit: Circuit | null
      readonly cursor: Cell
      readonly item?: PaletteItemId
    }
  | { readonly type: 'edit-params' }
  | { readonly type: 'none' }

const ARROWS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

function refAt(circuit: Circuit, cell: Cell): OperationRef | null {
  const column = circuit.columns[cell.column]
  const index = column ? operationAt(column, cell.qubit) : -1
  return index === -1 ? null : { column: cell.column, index }
}

function isControlAt(circuit: Circuit, ref: OperationRef, qubit: number): boolean {
  const op = circuit.columns[ref.column]?.[ref.index]
  return op !== undefined && op.kind !== 'measure' && (op.controls ?? []).includes(qubit)
}

/** Alt+arrow: moves the operation (or, vertically, a control dot or swap end) under the cursor. */
function move(circuit: Circuit, cursor: Cell, dx: number, dy: number): KeyCommand {
  const ref = refAt(circuit, cursor)
  const fail: KeyCommand = { type: 'edit', action: 'move', circuit: null, cursor }
  if (!ref) return fail
  if (dx !== 0) {
    const moved = nudgeOperation(circuit, ref, dx < 0 ? -1 : 1)
    return moved
      ? {
          type: 'edit',
          action: 'move',
          circuit: moved.circuit,
          cursor: { column: moved.column, qubit: cursor.qubit },
        }
      : fail
  }
  const to = cursor.qubit + dy
  const op = circuit.columns[ref.column]?.[ref.index]
  const ownPart =
    isControlAt(circuit, ref, cursor.qubit) ||
    (op?.kind === 'swap' && op.targets.includes(cursor.qubit))
  const next = ownPart
    ? moveOperationQubit(circuit, ref, cursor.qubit, to)
    : moveOperation(circuit, ref, ref.column, dy)
  return {
    type: 'edit',
    action: 'move',
    circuit: next,
    cursor: { column: cursor.column, qubit: to },
  }
}

/**
 * Interprets a key press in the circuit grid. Pure, so the whole keyboard model is testable;
 * the component only applies the result.
 */
export function keyCommand(circuit: Circuit, cursor: Cell, input: KeyInput): KeyCommand {
  if (input.ctrlKey || input.metaKey) return { type: 'none' }
  const arrow = ARROWS[input.key]
  if (arrow) {
    const [dx, dy] = arrow
    if (input.altKey) return move(circuit, cursor, dx, dy)
    return { type: 'cursor', cursor: { column: cursor.column + dx, qubit: cursor.qubit + dy } }
  }
  if (input.altKey) return { type: 'none' }

  switch (input.key) {
    case 'Home':
      return { type: 'cursor', cursor: { column: 0, qubit: cursor.qubit } }
    case 'End':
      return { type: 'cursor', cursor: { column: circuit.columns.length, qubit: cursor.qubit } }
    case 'Enter': {
      const ref = refAt(circuit, cursor)
      const op = ref && circuit.columns[ref.column]?.[ref.index]
      return op?.kind === 'gate' && (op.params?.length ?? 0) > 0
        ? { type: 'edit-params' }
        : { type: 'none' }
    }
    case 'Insert':
      return {
        type: 'edit',
        action: 'column',
        circuit: insertColumn(circuit, cursor.column),
        cursor,
      }
    case 'Delete':
    case 'Backspace': {
      if (input.shiftKey) {
        return {
          type: 'edit',
          action: 'column',
          circuit: deleteColumn(circuit, cursor.column),
          cursor,
        }
      }
      const ref = refAt(circuit, cursor)
      if (!ref) return { type: 'edit', action: 'remove', circuit: null, cursor }
      const next = isControlAt(circuit, ref, cursor.qubit)
        ? removeControl(circuit, ref, cursor.qubit)
        : removeOperation(circuit, ref)
      return { type: 'edit', action: 'remove', circuit: next, cursor }
    }
    default: {
      const item = itemForShortcut(input.key)
      if (!item) return { type: 'none' }
      return {
        type: 'edit',
        action: 'insert',
        circuit: insertItem(circuit, item, cursor),
        cursor,
        item,
      }
    }
  }
}
