import { type Circuit, type Operation, operationQubits } from '../core/circuit'
import type { MeasurementRecord } from '../core/simulator'
import type { ColumnSummary, RunSummary } from '../worker/protocol'

/**
 * One-line captions for the player: what a step did, judged from the operations in its column
 * and the change between the state before and after it. Language-free; the UI words it.
 */

export type StepEffect =
  | { readonly type: 'measured'; readonly results: readonly MeasurementRecord[] }
  | { readonly type: 'entangled'; readonly qubits: readonly number[] }
  | { readonly type: 'disentangled'; readonly qubits: readonly number[] }
  | { readonly type: 'superposition'; readonly qubits: readonly number[] }
  | {
      readonly type: 'definite'
      readonly qubits: readonly number[]
      readonly values: readonly (0 | 1)[]
    }
  | { readonly type: 'phase' }
  | { readonly type: 'probabilities' }
  | { readonly type: 'unchanged' }

export type Caption =
  | { readonly type: 'initial' }
  | { readonly type: 'empty' }
  | {
      readonly type: 'step'
      readonly operations: readonly Operation[]
      readonly effect: StepEffect
    }

const EPS = 1e-6

const blochLength = (summary: ColumnSummary, q: number) =>
  Math.hypot(
    summary.bloch[3 * q] ?? 0,
    summary.bloch[3 * q + 1] ?? 0,
    summary.bloch[3 * q + 2] ?? 0,
  )

const isDefinite = (p: number) => p < EPS || p > 1 - EPS
/** A qubit with a Bloch vector of length 1 is not entangled with the rest. */
const pure = (s: ColumnSummary, q: number) => blochLength(s, q) > 1 - EPS
const p1 = (s: ColumnSummary, q: number) => s.qubitP1[q] ?? 0

function sameOutcomes(a: ColumnSummary, b: ColumnSummary): boolean {
  if (a.outcomes.truncated || b.outcomes.truncated) return false
  if (a.outcomes.indices.length !== b.outcomes.indices.length) return false
  return Array.from(a.outcomes.indices).every(
    (index, k) =>
      index === b.outcomes.indices[k] &&
      Math.abs((a.outcomes.probabilities[k] ?? 0) - (b.outcomes.probabilities[k] ?? 0)) < EPS,
  )
}

/**
 * True when two states with the same outcomes are equal up to a global phase: |⟨a|b⟩| = 1.
 * Only valid after `sameOutcomes`, which guarantees the same complete list of basis states.
 */
function sameUpToGlobalPhase(a: ColumnSummary, b: ColumnSummary): boolean {
  const x = a.outcomes.amplitudes
  const y = b.outcomes.amplitudes
  let re = 0
  let im = 0
  for (let k = 0; k < x.length; k += 2) {
    // conj(a)·b
    re += (x[k] ?? 0) * (y[k] ?? 0) + (x[k + 1] ?? 0) * (y[k + 1] ?? 0)
    im += (x[k] ?? 0) * (y[k + 1] ?? 0) - (x[k + 1] ?? 0) * (y[k] ?? 0)
  }
  return Math.hypot(re, im) > 1 - EPS
}

/** The most notable change between two states on the qubits a column touches. */
export function stepEffect(
  before: ColumnSummary,
  after: ColumnSummary,
  qubits: readonly number[],
): StepEffect {
  if (after.measurements.length > 0) return { type: 'measured', results: after.measurements }

  const entangled = qubits.filter((q) => pure(before, q) && !pure(after, q))
  if (entangled.length > 0) return { type: 'entangled', qubits: entangled }
  const disentangled = qubits.filter((q) => !pure(before, q) && pure(after, q))
  if (disentangled.length > 0) return { type: 'disentangled', qubits: disentangled }

  const spread = qubits.filter((q) => isDefinite(p1(before, q)) && !isDefinite(p1(after, q)))
  if (spread.length > 0) return { type: 'superposition', qubits: spread }
  const settled = qubits.filter(
    (q) =>
      isDefinite(p1(after, q)) &&
      (!isDefinite(p1(before, q)) || Math.abs(p1(before, q) - p1(after, q)) > 0.5),
  )
  if (settled.length > 0) {
    return {
      type: 'definite',
      qubits: settled,
      values: settled.map((q) => (p1(after, q) > 0.5 ? 1 : 0)),
    }
  }

  if (sameOutcomes(before, after)) {
    return sameUpToGlobalPhase(before, after) ? { type: 'unchanged' } : { type: 'phase' }
  }
  return { type: 'probabilities' }
}

/**
 * Caption of player step `step` (0 = the initial state, k = after column k−1) of `result`, the
 * run of `circuit`.
 */
export function captionFor(circuit: Circuit, result: RunSummary, step: number): Caption {
  if (step <= 0) return { type: 'initial' }
  const operations = circuit.columns[step - 1] ?? []
  const before = result.columns[step - 1]
  const after = result.columns[step]
  if (operations.length === 0 || !before || !after) return { type: 'empty' }
  const qubits = [...new Set(operations.flatMap(operationQubits))]
  return { type: 'step', operations, effect: stepEffect(before, after, qubits) }
}
