import { type Circuit, operationQubits } from './circuit'

/**
 * Helpers for running a circuit many times ("shots") and counting the classical outcomes.
 *
 * The read-out qubits are the measured ones; a circuit without measurements is read out on every
 * qubit at the end, as on real hardware. When no operation touches a qubit after it is measured,
 * every measurement can be moved to the end without changing the statistics (measurement commutes
 * with operations on other qubits), so one simulation and sampling the final state is enough.
 */

/** The qubits read out by a shot, ascending: the measured ones, or all qubits if none is. */
export function readoutQubits(circuit: Circuit): number[] {
  const measured = new Set<number>()
  for (const column of circuit.columns) {
    for (const op of column) if (op.kind === 'measure') measured.add(op.target)
  }
  if (measured.size === 0) return Array.from({ length: circuit.numQubits }, (_, q) => q)
  return [...measured].toSorted((a, b) => a - b)
}

/** True when no operation acts on a qubit (as target or control) after it has been measured. */
export function canSampleAtEnd(circuit: Circuit): boolean {
  const measured = new Set<number>()
  for (const column of circuit.columns) {
    for (const op of column) {
      if (operationQubits(op).some((q) => measured.has(q))) return false
    }
    for (const op of column) if (op.kind === 'measure') measured.add(op.target)
  }
  return true
}

/** The circuit with its measurements removed (for sampling the final state instead). */
export function withoutMeasurements(circuit: Circuit): Circuit {
  return {
    numQubits: circuit.numQubits,
    columns: circuit.columns.map((column) => column.filter((op) => op.kind !== 'measure')),
  }
}

/** The read-out value of a basis state: bit j is the bit of `qubits[j]`. */
export function projectOutcome(index: number, qubits: readonly number[]): number {
  let value = 0
  for (let j = 0; j < qubits.length; j++) {
    if ((index >>> (qubits[j] ?? 0)) & 1) value |= 1 << j
  }
  return value >>> 0
}

/** Sorted outcome/count arrays from a count map. */
export function countArrays(counts: ReadonlyMap<number, number>): {
  outcomes: Uint32Array
  counts: Uint32Array
} {
  const entries = [...counts.entries()].toSorted((a, b) => a[0] - b[0])
  return {
    outcomes: Uint32Array.from(entries, ([outcome]) => outcome),
    counts: Uint32Array.from(entries, ([, count]) => count),
  }
}

/** Largest number of shots one request may ask for. */
export const MAX_SHOTS = 100_000
