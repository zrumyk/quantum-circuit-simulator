import type { Random } from './random'
import { dimension, probabilities, type StateVector } from './state-vector'

/**
 * Measurement in the computational basis (Born rule).
 */

function checkQubit(state: StateVector, qubit: number): void {
  if (!Number.isInteger(qubit) || qubit < 0 || qubit >= state.numQubits) {
    throw new RangeError(`Qubit ${String(qubit)} is outside 0…${state.numQubits - 1}`)
  }
}

/** Probability that measuring `qubit` gives 1. */
export function probabilityOfOne(state: StateVector, qubit: number): number {
  checkQubit(state, qubit)
  const bit = 1 << qubit
  const amps = state.amplitudes
  let p = 0
  const size = dimension(state)
  for (let i = 0; i < size; i++) {
    if ((i & bit) === 0) continue
    p += amps[2 * i] * amps[2 * i] + amps[2 * i + 1] * amps[2 * i + 1]
  }
  return Math.min(1, p)
}

/** P(1) of every qubit, index = qubit. Cheap enough for the far zoom level at 20 qubits. */
export function qubitProbabilities(state: StateVector): Float64Array {
  const result = new Float64Array(state.numQubits)
  const probs = probabilities(state)
  for (let i = 0; i < probs.length; i++) {
    const p = probs[i]
    if (p === 0) continue
    for (let q = 0; q < state.numQubits; q++) if ((i >> q) & 1) result[q] += p
  }
  return result
}

export interface MeasurementResult {
  readonly outcome: 0 | 1
  /** Probability the outcome had before the measurement. */
  readonly probability: number
}

/**
 * Measures one qubit and collapses the state in place: amplitudes that disagree with the
 * outcome become 0 and the rest are renormalised.
 */
export function measureQubit(state: StateVector, qubit: number, random: Random): MeasurementResult {
  const p1 = probabilityOfOne(state, qubit)
  // Guard against picking an outcome whose probability is only rounding noise.
  let outcome: 0 | 1 = random() < p1 ? 1 : 0
  if (outcome === 1 && p1 < 1e-12) outcome = 0
  if (outcome === 0 && 1 - p1 < 1e-12) outcome = 1
  const probability = outcome === 1 ? p1 : 1 - p1

  const bit = 1 << qubit
  const factor = 1 / Math.sqrt(probability)
  const amps = state.amplitudes
  const size = dimension(state)
  for (let i = 0; i < size; i++) {
    const keep = ((i & bit) !== 0) === (outcome === 1)
    amps[2 * i] = keep ? amps[2 * i] * factor : 0
    amps[2 * i + 1] = keep ? amps[2 * i + 1] * factor : 0
  }
  return { outcome, probability }
}

/**
 * Simulates `shots` measurements of all qubits without changing the state.
 * Returns counts per basis-state index (only outcomes that occurred).
 */
export function sampleCounts(
  state: StateVector,
  shots: number,
  random: Random,
): Map<number, number> {
  if (!Number.isInteger(shots) || shots < 0) {
    throw new RangeError(`Shot count must be a non-negative integer, got ${String(shots)}`)
  }
  const probs = probabilities(state)
  const cumulative = new Float64Array(probs.length)
  let total = 0
  for (let i = 0; i < probs.length; i++) {
    total += probs[i]
    cumulative[i] = total
  }

  const counts = new Map<number, number>()
  for (let shot = 0; shot < shots; shot++) {
    const r = random() * total
    // First index whose cumulative probability exceeds r.
    let lo = 0
    let hi = cumulative.length - 1
    while (lo < hi) {
      const mid = (lo + hi) >>> 1
      if (cumulative[mid] > r) hi = mid
      else lo = mid + 1
    }
    counts.set(lo, (counts.get(lo) ?? 0) + 1)
  }
  return counts
}
