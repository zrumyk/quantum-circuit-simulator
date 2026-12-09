import { blochVectors } from '../core/reduced'
import type { MeasurementRecord } from '../core/simulator'
import { dimension, type StateVector } from '../core/state-vector'
import type { ColumnSummary, Outcomes } from './protocol'

/** Registers up to this many qubits report every non-zero outcome. */
export const FULL_OUTCOMES_MAX_QUBITS = 12
/** Larger registers report only this many most likely outcomes. */
export const TOP_OUTCOMES = 256

const NEGLIGIBLE = 1e-12

/**
 * The most likely basis states, sorted by index. All non-negligible ones for small registers;
 * otherwise the top `limit` found with a min-heap in O(2ⁿ log limit).
 */
export function topOutcomes(state: StateVector, limit = TOP_OUTCOMES): Outcomes {
  const amps = state.amplitudes
  const size = dimension(state)
  const keepAll = state.numQubits <= FULL_OUTCOMES_MAX_QUBITS

  const heapIndex = new Uint32Array(keepAll ? size : limit)
  const heapProb = new Float64Array(heapIndex.length)
  let count = 0
  let truncated = false

  const swap = (a: number, b: number) => {
    const i = heapIndex[a]
    heapIndex[a] = heapIndex[b]
    heapIndex[b] = i
    const p = heapProb[a]
    heapProb[a] = heapProb[b]
    heapProb[b] = p
  }

  for (let i = 0; i < size; i++) {
    const p = amps[2 * i] * amps[2 * i] + amps[2 * i + 1] * amps[2 * i + 1]
    if (p < NEGLIGIBLE) continue
    if (keepAll) {
      heapIndex[count] = i
      heapProb[count] = p
      count++
      continue
    }
    if (count < limit) {
      // Sift up into the min-heap.
      let k = count++
      heapIndex[k] = i
      heapProb[k] = p
      while (k > 0) {
        const parent = (k - 1) >> 1
        if (heapProb[parent] <= heapProb[k]) break
        swap(parent, k)
        k = parent
      }
    } else if (p > heapProb[0]) {
      truncated = true
      heapIndex[0] = i
      heapProb[0] = p
      // Sift down.
      let k = 0
      for (;;) {
        const left = 2 * k + 1
        const right = left + 1
        let smallest = k
        if (left < limit && heapProb[left] < heapProb[smallest]) smallest = left
        if (right < limit && heapProb[right] < heapProb[smallest]) smallest = right
        if (smallest === k) break
        swap(k, smallest)
        k = smallest
      }
    } else {
      truncated = true
    }
  }

  const order = Array.from({ length: count }, (_, k) => k).toSorted(
    (a, b) => heapIndex[a] - heapIndex[b],
  )
  const indices = Uint32Array.from(order, (k) => heapIndex[k])
  const amplitudes = new Float64Array(2 * indices.length)
  indices.forEach((index, j) => {
    amplitudes[2 * j] = amps[2 * index]
    amplitudes[2 * j + 1] = amps[2 * index + 1]
  })
  return {
    indices,
    probabilities: Float64Array.from(order, (k) => heapProb[k]),
    amplitudes,
    truncated,
  }
}

export function summarizeState(
  state: StateVector,
  column: number,
  measurements: readonly MeasurementRecord[],
): ColumnSummary {
  const bloch = new Float64Array(3 * state.numQubits)
  const qubitP1 = new Float64Array(state.numQubits)
  blochVectors(state).forEach((v, q) => {
    bloch[3 * q] = v.x
    bloch[3 * q + 1] = v.y
    bloch[3 * q + 2] = v.z
    // z = P(0) − P(1), so P(1) = (1 − z) / 2; this saves a second pass over the state.
    qubitP1[q] = Math.min(1, Math.max(0, (1 - v.z) / 2))
  })
  return {
    column,
    qubitP1,
    bloch,
    outcomes: topOutcomes(state),
    measurements,
  }
}
