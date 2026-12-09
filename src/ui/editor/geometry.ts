import type { Circuit } from '../../core/circuit'

/** Layout of the circuit drawing, in CSS pixels. */
export const ROW = 48
export const COLUMN = 60
/** Room for the qubit labels left of the wires. */
export const LEFT = 72
/** Centre of the first wire; the step numbers sit above it. */
export const TOP = 44
/** Empty columns shown after the last one, so there is always room to drop. */
const SPARE_COLUMNS = 2
const MIN_COLUMNS = 8

export const wireY = (qubit: number) => TOP + qubit * ROW
export const columnX = (column: number) => LEFT + COLUMN / 2 + column * COLUMN

/** Columns drawn for a circuit (and, while dragging, for the circuit the drop would produce). */
export function visibleColumns(circuit: Circuit, other?: Circuit | null): number {
  const used = Math.max(circuit.columns.length, other?.columns.length ?? 0)
  return Math.max(MIN_COLUMNS, used + SPARE_COLUMNS)
}
