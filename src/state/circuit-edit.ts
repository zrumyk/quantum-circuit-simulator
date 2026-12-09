import { type Circuit, type Operation, operationQubits } from '../core/circuit'

/**
 * Pure editing operations on a circuit, used by the editor store. Every function returns a new
 * circuit, or `null` when the edit is not possible (the caller then leaves the circuit alone).
 *
 * Editor rules on top of the core model:
 * - Within one column, operations must not overlap vertically: the span from an operation's top
 *   qubit to its bottom qubit may not contain a qubit of another operation. The connector line of
 *   a controlled gate would otherwise run through an unrelated gate.
 * - Cells are free: a gate can go into any column. Placing it where the column has no room
 *   inserts a new column there instead.
 * - Empty columns at the end are trimmed after every edit; empty inner columns stay until deleted.
 */

/** Largest register the editor allows (decision: matches the engine and worker target). */
export const EDITOR_MAX_QUBITS = 20

/** Address of one operation: its column and its index inside the column. */
export interface OperationRef {
  readonly column: number
  readonly index: number
}

type Column = readonly Operation[]

export function span(op: Operation): readonly [number, number] {
  const qubits = operationQubits(op)
  return [Math.min(...qubits), Math.max(...qubits)]
}

/** Shifts every qubit of an operation by `delta`. */
export function shiftOperation(op: Operation, delta: number): Operation {
  return mapQubits(op, (q) => q + delta)
}

/** True when `op` fits into `column` (ignoring the operation at `ignore`) on `numQubits` wires. */
export function fits(column: Column, op: Operation, numQubits: number, ignore = -1): boolean {
  const qubits = operationQubits(op)
  if (new Set(qubits).size !== qubits.length) return false
  if (qubits.some((q) => !Number.isInteger(q) || q < 0 || q >= numQubits)) return false
  const [top, bottom] = span(op)
  return column.every((other, k) => {
    if (k === ignore) return true
    const [otherTop, otherBottom] = span(other)
    return bottom < otherTop || otherBottom < top
  })
}

/** Index of the operation in `column` that touches `qubit`, or −1. */
export function operationAt(column: Column, qubit: number): number {
  return column.findIndex((op) => operationQubits(op).includes(qubit))
}

/** Index of the operation whose span covers `qubit` (touching it or crossing it), or −1. */
export function operationCovering(column: Column, qubit: number): number {
  return column.findIndex((op) => {
    const [top, bottom] = span(op)
    return top <= qubit && qubit <= bottom
  })
}

export function trimTrailing(circuit: Circuit): Circuit {
  let end = circuit.columns.length
  while (end > 0 && circuit.columns[end - 1]?.length === 0) end--
  return end === circuit.columns.length
    ? circuit
    : { ...circuit, columns: circuit.columns.slice(0, end) }
}

function withColumns(circuit: Circuit, columns: Column[]): Circuit {
  return trimTrailing({ ...circuit, columns })
}

/**
 * Places `op` in `column`. A column past the end is created (with empty columns in between);
 * an occupied spot inserts a new column at `column`, moving the rest to the right.
 */
export function placeOperation(circuit: Circuit, column: number, op: Operation): Circuit | null {
  const n = circuit.numQubits
  if (!Number.isInteger(column) || column < 0) return null
  if (!fits([], op, n)) return null
  const columns: Column[] = [...circuit.columns]
  while (columns.length < column) columns.push([])
  const existing = columns[column]
  if (existing === undefined) columns.push([op])
  else if (fits(existing, op, n)) columns[column] = [...existing, op]
  else columns.splice(column, 0, [op])
  return withColumns(circuit, columns)
}

function getOperation(circuit: Circuit, ref: OperationRef): Operation | undefined {
  return circuit.columns[ref.column]?.[ref.index]
}

export function removeOperation(circuit: Circuit, ref: OperationRef): Circuit | null {
  const column = circuit.columns[ref.column]
  if (!column || column[ref.index] === undefined) return null
  const columns = [...circuit.columns]
  columns[ref.column] = column.filter((_, k) => k !== ref.index)
  return withColumns(circuit, columns)
}

/**
 * Moves a whole operation to `toColumn`, shifting its qubits by `qubitDelta`. Inside its own
 * column it moves in place when there is room; elsewhere it is placed like a new operation.
 */
export function moveOperation(
  circuit: Circuit,
  ref: OperationRef,
  toColumn: number,
  qubitDelta: number,
): Circuit | null {
  const op = getOperation(circuit, ref)
  if (!op) return null
  const moved = shiftOperation(op, qubitDelta)
  if (!fits([], moved, circuit.numQubits)) return null
  if (toColumn === ref.column) {
    const column = circuit.columns[ref.column] ?? []
    if (qubitDelta === 0) return null
    if (fits(column, moved, circuit.numQubits, ref.index)) {
      const columns = [...circuit.columns]
      columns[ref.column] = column.map((other, k) => (k === ref.index ? moved : other))
      return withColumns(circuit, columns)
    }
  }
  const removed = removeOperation(circuit, ref)
  if (!removed) return null
  // Keep the source column even if it became empty, so column indices stay where the user aimed.
  const padded: Circuit =
    removed.columns.length < circuit.columns.length
      ? {
          ...removed,
          columns: [
            ...removed.columns,
            ...Array.from({ length: circuit.columns.length - removed.columns.length }, () => []),
          ],
        }
      : removed
  return placeOperation(padded, toColumn, moved)
}

/** The control lists of an operation, empty for measurements. */
function controlsOf(op: Operation): readonly number[] {
  return op.kind === 'measure' ? [] : (op.controls ?? [])
}

function withControls(op: Operation, controls: readonly number[]): Operation | null {
  if (op.kind === 'measure') return null
  const sorted = controls.toSorted((a, b) => a - b)
  if (sorted.length === 0) {
    const { controls: _removed, ...rest } = op
    return rest
  }
  return { ...op, controls: sorted }
}

/**
 * Adds a control on `qubit` to the operation in `column` it can join: a gate or swap whose
 * extended span still overlaps nothing else, the nearest one first.
 */
export function addControl(circuit: Circuit, column: number, qubit: number): Circuit | null {
  const ops = circuit.columns[column]
  if (!ops || qubit < 0 || qubit >= circuit.numQubits) return null
  if (operationAt(ops, qubit) !== -1) return null
  const distance = (op: Operation) => {
    const [top, bottom] = span(op)
    return Math.max(top - qubit, qubit - bottom, 0)
  }
  const candidates = ops
    .map((op, index) => ({ op, index }))
    .filter(({ op }) => op.kind !== 'measure')
    .toSorted((a, b) => distance(a.op) - distance(b.op))
  for (const { op, index } of candidates) {
    const next = withControls(op, [...controlsOf(op), qubit])
    if (next && fits(ops, next, circuit.numQubits, index)) {
      const columns = [...circuit.columns]
      columns[column] = ops.map((other, k) => (k === index ? next : other))
      return withColumns(circuit, columns)
    }
  }
  return null
}

export function removeControl(circuit: Circuit, ref: OperationRef, qubit: number): Circuit | null {
  const op = getOperation(circuit, ref)
  if (!op || !controlsOf(op).includes(qubit)) return null
  const next = withControls(
    op,
    controlsOf(op).filter((q) => q !== qubit),
  )
  return next ? replaceOperation(circuit, ref, next) : null
}

/**
 * Moves one qubit of an operation (a control dot or a swap end) to another wire in the same
 * column. The target of a gate moves with the whole operation instead.
 */
export function moveOperationQubit(
  circuit: Circuit,
  ref: OperationRef,
  from: number,
  to: number,
): Circuit | null {
  const op = getOperation(circuit, ref)
  if (!op || from === to) return null
  let next: Operation | null = null
  if (controlsOf(op).includes(from)) {
    next = withControls(
      op,
      controlsOf(op).map((q) => (q === from ? to : q)),
    )
  } else if (op.kind === 'swap' && op.targets.includes(from)) {
    next = {
      ...op,
      targets: [
        op.targets[0] === from ? to : op.targets[0],
        op.targets[1] === from ? to : op.targets[1],
      ],
    }
  }
  return next ? replaceOperation(circuit, ref, next) : null
}

/** Replaces one operation; `null` when the replacement does not fit. */
export function replaceOperation(
  circuit: Circuit,
  ref: OperationRef,
  op: Operation,
): Circuit | null {
  const column = circuit.columns[ref.column]
  if (!column || column[ref.index] === undefined) return null
  if (!fits(column, op, circuit.numQubits, ref.index)) return null
  const columns = [...circuit.columns]
  columns[ref.column] = column.map((other, k) => (k === ref.index ? op : other))
  return withColumns(circuit, columns)
}

export function setParams(
  circuit: Circuit,
  ref: OperationRef,
  params: readonly number[],
): Circuit | null {
  const op = getOperation(circuit, ref)
  if (op?.kind !== 'gate' || !op.params || op.params.length !== params.length) return null
  if (!params.every(Number.isFinite)) return null
  return replaceOperation(circuit, ref, { ...op, params: [...params] })
}

export function insertColumn(circuit: Circuit, at: number): Circuit | null {
  if (at < 0 || at > circuit.columns.length) return null
  const columns = [...circuit.columns]
  columns.splice(at, 0, [])
  // An empty column at the end would be trimmed at once, so inserting there changes nothing.
  return withColumns(circuit, columns)
}

export function deleteColumn(circuit: Circuit, at: number): Circuit | null {
  if (at < 0 || at >= circuit.columns.length) return null
  return withColumns(
    circuit,
    circuit.columns.filter((_, k) => k !== at),
  )
}

export function addQubit(circuit: Circuit): Circuit | null {
  if (circuit.numQubits >= EDITOR_MAX_QUBITS) return null
  return { ...circuit, numQubits: circuit.numQubits + 1 }
}

/**
 * Removes wire `qubit`. Operations that act on it are removed; as a control it is dropped from
 * the operation. Wires below move up by one.
 */
export function removeQubit(circuit: Circuit, qubit: number): Circuit | null {
  if (circuit.numQubits <= 1 || qubit < 0 || qubit >= circuit.numQubits) return null
  const renumber = (q: number) => (q > qubit ? q - 1 : q)
  const columns = circuit.columns.map((column) =>
    column.flatMap((op): Operation[] => {
      const targets = op.kind === 'swap' ? op.targets : [op.target]
      if (targets.includes(qubit)) return []
      const controls = controlsOf(op).filter((q) => q !== qubit)
      const reduced = op.kind === 'measure' ? op : withControls(op, controls)
      if (!reduced) return []
      return [mapQubits(reduced, renumber)]
    }),
  )
  return withColumns({ ...circuit, numQubits: circuit.numQubits - 1 }, columns)
}

/** Renames every qubit of an operation. */
export function mapQubits(op: Operation, map: (q: number) => number): Operation {
  switch (op.kind) {
    case 'gate':
      return {
        ...op,
        target: map(op.target),
        ...(op.controls ? { controls: op.controls.map(map) } : {}),
      }
    case 'swap':
      return {
        ...op,
        targets: [map(op.targets[0]), map(op.targets[1])],
        ...(op.controls ? { controls: op.controls.map(map) } : {}),
      }
    case 'measure':
      return { ...op, target: map(op.target) }
  }
}

export function clearCircuit(circuit: Circuit): Circuit | null {
  return circuit.columns.length === 0 ? null : { ...circuit, columns: [] }
}

/**
 * Moves an operation one step left (−1) or right (+1), as the keyboard does. If it fits into the
 * neighbouring column it joins it; otherwise it gets a new column of its own on the far side of
 * that neighbour. A source column left empty is removed, so repeated moves do not leave gaps.
 * Returns the new circuit and the operation's new column.
 */
export function nudgeOperation(
  circuit: Circuit,
  ref: OperationRef,
  direction: -1 | 1,
): { circuit: Circuit; column: number } | null {
  const op = getOperation(circuit, ref)
  if (!op) return null
  const target = ref.column + direction
  if (target < 0) return null
  const neighbour = circuit.columns[target] ?? []
  const columns: Column[] = [...circuit.columns]
  columns[ref.column] = (columns[ref.column] ?? []).filter((_, k) => k !== ref.index)
  while (columns.length <= target) columns.push([])

  let column = target
  let source = ref.column
  if (fits(neighbour, op, circuit.numQubits)) {
    columns[target] = [...neighbour, op]
  } else {
    column = direction === 1 ? target + 1 : target
    columns.splice(column, 0, [op])
    if (column <= ref.column) source++
  }
  if (columns[source]?.length === 0) {
    columns.splice(source, 1)
    if (column > source) column--
  }
  return { circuit: withColumns(circuit, columns), column }
}
