import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { type Circuit, parseCircuit, serializeCircuit } from '../core/circuit'
import { EDITOR_MAX_QUBITS, fits } from './circuit-edit'
import { DEMOS } from './workspace'

/** localStorage key of the circuit being edited. */
export const CIRCUIT_STORAGE_KEY = 'qcs-circuit'

/** Most undo steps kept; older ones are dropped. */
export const HISTORY_LIMIT = 200

/** A cell of the editing grid: a column (time step) and a qubit (wire). */
export interface Cell {
  readonly column: number
  readonly qubit: number
}

interface EditorStore {
  readonly circuit: Circuit
  /** Earlier circuits, oldest first. */
  readonly past: readonly Circuit[]
  /** Circuits undone, the next redo last. */
  readonly future: readonly Circuit[]
  /** Keyboard cursor and selection: the cell edits by keyboard apply to. */
  readonly cursor: Cell
  /**
   * Applies an edit produced by a pure function from `circuit-edit`. `null` (edit not possible)
   * changes nothing. Returns whether the circuit changed.
   */
  edit(update: (circuit: Circuit) => Circuit | null): boolean
  /** Replaces the circuit, for example with an example; undoable. */
  load(circuit: Circuit): void
  undo(): void
  redo(): void
  setCursor(cell: Cell): void
}

function clampCursor(cursor: Cell, circuit: Circuit): Cell {
  return {
    column: Math.min(Math.max(0, cursor.column), circuit.columns.length),
    qubit: Math.min(Math.max(0, cursor.qubit), circuit.numQubits - 1),
  }
}

/**
 * Reads a stored circuit: the public JSON format, validated like any untrusted file, and within
 * the editor's limits. Anything else is ignored.
 */
export function restoreCircuit(stored: unknown): Circuit | undefined {
  if (typeof stored !== 'string') return undefined
  const result = parseCircuit(stored)
  if (!result.ok) return undefined
  const { circuit } = result
  if (circuit.numQubits > EDITOR_MAX_QUBITS) return undefined
  const editable = circuit.columns.every((column) =>
    column.every((op, k) => fits(column, op, circuit.numQubits, k)),
  )
  return editable ? circuit : undefined
}

interface Stored {
  readonly circuit: string
}

/**
 * The circuit being edited, its undo/redo history and the cursor. The circuit (not the history)
 * is kept in localStorage, so a reload continues where the user left off.
 */
export const useEditor = create<EditorStore>()(
  persist(
    (set, get) => {
      const commit = (next: Circuit) => {
        const { circuit, past, cursor } = get()
        set({
          circuit: next,
          past: [...past, circuit].slice(-HISTORY_LIMIT),
          future: [],
          cursor: clampCursor(cursor, next),
        })
      }

      return {
        circuit: DEMOS.bell,
        past: [],
        future: [],
        cursor: { column: 0, qubit: 0 },
        edit(update) {
          const { circuit } = get()
          const next = update(circuit)
          if (!next || next === circuit) return false
          commit(next)
          return true
        },
        load(circuit) {
          if (circuit !== get().circuit) commit(circuit)
        },
        undo() {
          const { circuit, past, future, cursor } = get()
          const previous = past.at(-1)
          if (!previous) return
          set({
            circuit: previous,
            past: past.slice(0, -1),
            future: [...future, circuit],
            cursor: clampCursor(cursor, previous),
          })
        },
        redo() {
          const { circuit, past, future, cursor } = get()
          const next = future.at(-1)
          if (!next) return
          set({
            circuit: next,
            past: [...past, circuit],
            future: future.slice(0, -1),
            cursor: clampCursor(cursor, next),
          })
        },
        setCursor(cell) {
          set({ cursor: clampCursor(cell, get().circuit) })
        },
      }
    },
    {
      name: CIRCUIT_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ circuit }): Stored => ({ circuit: serializeCircuit(circuit) }),
      merge: (persisted, current) => {
        const circuit = restoreCircuit((persisted as Partial<Stored> | undefined)?.circuit)
        return circuit ? { ...current, circuit } : current
      },
    },
  ),
)
