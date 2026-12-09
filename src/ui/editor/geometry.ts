import type { Circuit } from '../../core/circuit'
import { type DetailLevel, detailLevel } from '../../state/view'

/** Base layout of the circuit drawing at zoom 1, in CSS pixels. */
export const ROW = 48
export const COLUMN = 60
/** Extra room after each column at the close level, for the inline Bloch spheres. */
export const SLOT = 52
/** Room for the qubit labels left of the wires (not zoomed). */
export const LEFT = 72
/** Centre of the first wire; the step numbers sit above it (not zoomed). */
export const TOP = 44
/** Empty columns shown after the last one, so there is always room to drop. */
const SPARE_COLUMNS = 2
const MIN_COLUMNS = 8

/** The circuit layout at one zoom. Everything that depends on the zoom comes from here. */
export interface Geometry {
  readonly zoom: number
  readonly level: DetailLevel
  /** Distance between wires. */
  readonly row: number
  /** Width of a column, including the sphere slot at the close level. */
  readonly column: number
  /** Width of the part of a column that holds the gate. */
  readonly gateWidth: number
  /** Width of the slot after the gate (0 below the close level). */
  readonly slot: number
  /** Scale of the gate glyphs. */
  readonly glyphScale: number
  readonly wireY: (qubit: number) => number
  /** Centre of a column's gate. */
  readonly columnX: (column: number) => number
  /** Left edge of a column. */
  readonly columnLeft: (column: number) => number
  /** Centre of the slot after a column's gate (the state after that column). */
  readonly slotX: (column: number) => number
}

export function geometry(zoom: number): Geometry {
  const level = detailLevel(zoom)
  const row = ROW * zoom
  const gateWidth = COLUMN * zoom
  const slot = level === 'close' ? SLOT * zoom : 0
  const column = gateWidth + slot
  const columnLeft = (c: number) => LEFT + c * column
  return {
    zoom,
    level,
    row,
    column,
    gateWidth,
    slot,
    glyphScale: zoom,
    wireY: (q) => TOP + q * row,
    columnX: (c) => columnLeft(c) + gateWidth / 2,
    columnLeft,
    slotX: (c) => columnLeft(c) + gateWidth + slot / 2,
  }
}

/** The default layout (zoom 1). */
export const DEFAULT_GEOMETRY = geometry(1)
export const wireY = DEFAULT_GEOMETRY.wireY
export const columnX = DEFAULT_GEOMETRY.columnX

/** Columns drawn for a circuit (and, while dragging, for the circuit the drop would produce). */
export function visibleColumns(circuit: Circuit, other?: Circuit | null): number {
  const used = Math.max(circuit.columns.length, other?.columns.length ?? 0)
  return Math.max(MIN_COLUMNS, used + SPARE_COLUMNS)
}

/** The zoom at which `columns` × `qubits` fit a viewport, staying at the middle level if possible. */
export function fitZoom(
  width: number,
  height: number,
  columns: number,
  qubits: number,
  clamp: (zoom: number) => number,
): number {
  const room = (w: number, h: number, column: number) =>
    Math.min((w - LEFT - 12) / (columns * column), (h - TOP - 12 + ROW / 2) / (qubits * ROW))
  const middle = room(width, height, COLUMN)
  const close = room(width, height, COLUMN + SLOT)
  // Wide viewports may fit the circuit at the close level, with the state drawn inline.
  if (detailLevel(close) === 'close') return clamp(close)
  return clamp(detailLevel(middle) === 'close' ? Math.min(middle, 1.49) : middle)
}

/** The range of indices of items of size `size` starting at `offset` visible in a viewport. */
export function visibleRange(
  scroll: number,
  extent: number,
  offset: number,
  size: number,
  count: number,
): { first: number; last: number } {
  const first = Math.max(0, Math.floor((scroll - offset) / size))
  const last = Math.min(count - 1, Math.ceil((scroll + extent - offset) / size) - 1)
  return { first: Math.min(first, Math.max(0, count - 1)), last: Math.max(last, 0) }
}
