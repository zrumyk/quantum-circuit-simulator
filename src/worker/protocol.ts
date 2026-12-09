import type { Circuit } from '../core/circuit'
import type { MeasurementRecord } from '../core/simulator'

/**
 * Typed messages between the main thread and the simulation worker.
 *
 * The worker is stateless between requests: every request carries the circuit and, where it
 * matters, the seed. Runs are deterministic for a seed, so the worker can recompute any column
 * on request instead of keeping 16 MiB snapshots per column at 20 qubits.
 */

/** Simulate a whole circuit and return a summary of the state after every column. */
export interface RunRequest {
  readonly type: 'run'
  readonly id: number
  readonly circuit: Circuit
  readonly seed?: number
}

/** The full state vector after `column` (−1 = initial state) of a run with this seed. */
export interface StateRequest {
  readonly type: 'state'
  readonly id: number
  readonly circuit: Circuit
  readonly seed: number
  readonly column: number
}

/** Pairwise mutual information after `column` for `qubits` (all by default). */
export interface PairwiseRequest {
  readonly type: 'pairwise'
  readonly id: number
  readonly circuit: Circuit
  readonly seed: number
  readonly column: number
  readonly qubits?: readonly number[]
}

/** Stop request `id` if it is still running. */
export interface CancelRequest {
  readonly type: 'cancel'
  readonly id: number
}

export type WorkerRequest = RunRequest | StateRequest | PairwiseRequest | CancelRequest

/** Probabilities of the most likely basis states, sorted by index. */
export interface Outcomes {
  readonly indices: Uint32Array
  readonly probabilities: Float64Array
  /** True when only the most likely outcomes were kept (large registers). */
  readonly truncated: boolean
}

/** What the views need about the state after one column; O(n) apart from `outcomes`. */
export interface ColumnSummary {
  /** −1 for the initial state, otherwise the column index. */
  readonly column: number
  /** P(1) per qubit. */
  readonly qubitP1: Float64Array
  /** Bloch vectors as x, y, z triples per qubit (length 3n). */
  readonly bloch: Float64Array
  readonly outcomes: Outcomes
  /** Measurements performed in this column. */
  readonly measurements: readonly MeasurementRecord[]
}

export interface RunSummary {
  readonly numQubits: number
  readonly seed: number
  /** `columns[0]` is the initial state, `columns[k]` the state after column k−1. */
  readonly columns: readonly ColumnSummary[]
  readonly durationMs: number
}

export type WorkerResponse =
  | { readonly type: 'run'; readonly id: number; readonly result: RunSummary }
  | { readonly type: 'state'; readonly id: number; readonly amplitudes: Float64Array }
  | { readonly type: 'pairwise'; readonly id: number; readonly matrix: Float64Array }
  | { readonly type: 'cancelled'; readonly id: number }
  | { readonly type: 'error'; readonly id: number; readonly message: string }

/** Every ArrayBuffer in a response, so it can be transferred instead of copied. */
export function transferables(response: WorkerResponse): ArrayBuffer[] {
  const buffers: ArrayBufferLike[] = []
  switch (response.type) {
    case 'run':
      for (const c of response.result.columns) {
        buffers.push(
          c.qubitP1.buffer,
          c.bloch.buffer,
          c.outcomes.indices.buffer,
          c.outcomes.probabilities.buffer,
        )
      }
      break
    case 'state':
      buffers.push(response.amplitudes.buffer)
      break
    case 'pairwise':
      buffers.push(response.matrix.buffer)
      break
    default:
      break
  }
  return buffers.filter((b): b is ArrayBuffer => b instanceof ArrayBuffer)
}
