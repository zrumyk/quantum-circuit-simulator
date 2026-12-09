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

/**
 * Samples of the real path through `column`: the state after column − 1 with the column's
 * unitary raised to t = k / count, k = 0…count (measurements are not unitary and are left out;
 * the last frame is the state just before them).
 */
export interface FramesRequest {
  readonly type: 'frames'
  readonly id: number
  readonly circuit: Circuit
  readonly seed: number
  readonly column: number
  readonly count: number
}

/** Joint marginal probabilities and pairwise mutual information of `qubits` after `column`. */
export interface SubsetRequest {
  readonly type: 'subset'
  readonly id: number
  readonly circuit: Circuit
  readonly seed: number
  readonly column: number
  readonly qubits: readonly number[]
}

/** Runs the circuit `shots` times and counts the measured outcomes. */
export interface ShotsRequest {
  readonly type: 'shots'
  readonly id: number
  readonly circuit: Circuit
  readonly seed: number
  readonly shots: number
}

/** Stop request `id` if it is still running. */
export interface CancelRequest {
  readonly type: 'cancel'
  readonly id: number
}

export type WorkerRequest =
  | RunRequest
  | StateRequest
  | PairwiseRequest
  | FramesRequest
  | SubsetRequest
  | ShotsRequest
  | CancelRequest

/** Probabilities of the most likely basis states, sorted by index. */
export interface Outcomes {
  readonly indices: Uint32Array
  readonly probabilities: Float64Array
  /** Amplitudes of the same basis states, interleaved re/im (length 2 × indices.length). */
  readonly amplitudes: Float64Array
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

/** Frames of one column's transition; see `FramesRequest`. */
export interface TransitionFrames {
  readonly column: number
  /** Number of steps; there are count + 1 frames, at t = 0, 1/count, …, 1. */
  readonly count: number
  readonly numQubits: number
  /** Bloch vectors per frame: frame k, qubit q at 3·(k·n + q). */
  readonly bloch: Float64Array
  /** Basis states whose amplitudes are tracked: those likely before or after the column. */
  readonly indices: Uint32Array
  /** Amplitudes per frame, interleaved re/im: frame k, state j at 2·(k·m + j). */
  readonly amplitudes: Float64Array
}

/** Marginals and correlations of a subset of qubits; see `SubsetRequest`. */
export interface SubsetSummary {
  readonly column: number
  readonly qubits: readonly number[]
  /**
   * Joint probabilities of the subset's 2ᵏ outcomes (bit j = qubits[j]); empty when the subset
   * is too large to list (more than `MAX_MARGINAL_QUBITS`).
   */
  readonly marginals: Float64Array
  /** k×k mutual information in bits, indexed by position in `qubits`. */
  readonly pairwise: Float64Array
}

/** Largest subset whose joint marginal distribution is listed. */
export const MAX_MARGINAL_QUBITS = 6

/** Counts of the outcomes of many runs; see `ShotsRequest`. */
export interface ShotsResult {
  readonly shots: number
  readonly seed: number
  /** The qubits read out, bit j of an outcome = qubits[j]. All qubits when nothing is measured. */
  readonly qubits: readonly number[]
  /** Outcome values that occurred, ascending, and how often. */
  readonly outcomes: Uint32Array
  readonly counts: Uint32Array
  /** True when the state was sampled once at the end instead of simulating every shot. */
  readonly sampledAtEnd: boolean
  readonly durationMs: number
}

export type WorkerResponse =
  | { readonly type: 'run'; readonly id: number; readonly result: RunSummary }
  | { readonly type: 'state'; readonly id: number; readonly amplitudes: Float64Array }
  | { readonly type: 'pairwise'; readonly id: number; readonly matrix: Float64Array }
  | { readonly type: 'frames'; readonly id: number; readonly frames: TransitionFrames }
  | { readonly type: 'subset'; readonly id: number; readonly subset: SubsetSummary }
  | { readonly type: 'shots'; readonly id: number; readonly shots: ShotsResult }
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
          c.outcomes.amplitudes.buffer,
        )
      }
      break
    case 'state':
      buffers.push(response.amplitudes.buffer)
      break
    case 'pairwise':
      buffers.push(response.matrix.buffer)
      break
    case 'frames': {
      const { bloch, indices, amplitudes } = response.frames
      buffers.push(bloch.buffer, indices.buffer, amplitudes.buffer)
      break
    }
    case 'subset':
      buffers.push(response.subset.marginals.buffer, response.subset.pairwise.buffer)
      break
    case 'shots':
      buffers.push(response.shots.outcomes.buffer, response.shots.counts.buffer)
      break
    default:
      break
  }
  return buffers.filter((b): b is ArrayBuffer => b instanceof ArrayBuffer)
}
