import type { Matrix2 } from './gates'
import type { StateVector } from './state-vector'

/**
 * In-place gate application.
 *
 * A single-qubit gate on qubit t mixes each pair of amplitudes whose indices differ only in
 * bit t. Controls restrict the update to indices where every control bit is 1. Cost: O(2ⁿ) per
 * gate, without ever building a 2ⁿ × 2ⁿ matrix.
 */

function checkQubits(state: StateVector, qubits: readonly number[]): void {
  const seen = new Set<number>()
  for (const q of qubits) {
    if (!Number.isInteger(q) || q < 0 || q >= state.numQubits) {
      throw new RangeError(`Qubit ${String(q)} is outside 0…${state.numQubits - 1}`)
    }
    if (seen.has(q)) throw new RangeError(`Qubit ${q} is used more than once in one gate`)
    seen.add(q)
  }
}

function controlMask(controls: readonly number[]): number {
  let mask = 0
  for (const c of controls) mask |= 1 << c
  return mask
}

/** Applies a 2×2 unitary to `target`, conditioned on all `controls` being |1⟩. */
export function applyMatrix(
  state: StateVector,
  matrix: Matrix2,
  target: number,
  controls: readonly number[] = [],
): void {
  checkQubits(state, [target, ...controls])
  const [m0, m1, m2, m3] = matrix
  const amps = state.amplitudes
  const size = 1 << state.numQubits
  const bit = 1 << target
  const cmask = controlMask(controls)

  for (let i = 0; i < size; i++) {
    if ((i & bit) !== 0 || (i & cmask) !== cmask) continue
    const j = i | bit
    const r0 = amps[2 * i]
    const i0 = amps[2 * i + 1]
    const r1 = amps[2 * j]
    const i1 = amps[2 * j + 1]
    amps[2 * i] = m0.re * r0 - m0.im * i0 + m1.re * r1 - m1.im * i1
    amps[2 * i + 1] = m0.re * i0 + m0.im * r0 + m1.re * i1 + m1.im * r1
    amps[2 * j] = m2.re * r0 - m2.im * i0 + m3.re * r1 - m3.im * i1
    amps[2 * j + 1] = m2.re * i0 + m2.im * r0 + m3.re * i1 + m3.im * r1
  }
}

/** Exchanges qubits `a` and `b`, conditioned on all `controls` being |1⟩ (Fredkin when one). */
export function applySwap(
  state: StateVector,
  a: number,
  b: number,
  controls: readonly number[] = [],
): void {
  checkQubits(state, [a, b, ...controls])
  const amps = state.amplitudes
  const size = 1 << state.numQubits
  const bitA = 1 << a
  const bitB = 1 << b
  const cmask = controlMask(controls)

  for (let i = 0; i < size; i++) {
    // Visit each |…a=1…b=0…⟩ ↔ |…a=0…b=1…⟩ pair once.
    if ((i & bitA) === 0 || (i & bitB) !== 0 || (i & cmask) !== cmask) continue
    const j = (i & ~bitA) | bitB
    const re = amps[2 * i]
    const im = amps[2 * i + 1]
    amps[2 * i] = amps[2 * j]
    amps[2 * i + 1] = amps[2 * j + 1]
    amps[2 * j] = re
    amps[2 * j + 1] = im
  }
}

/**
 * Applies a 2×2 unitary to the two-dimensional subspace that SWAP exchanges:
 * basis order (|…a=0, b=1…⟩, |…a=1, b=0…⟩), conditioned on all `controls` being |1⟩.
 * With the Pauli X matrix this is exactly SWAP; with X^t it is SWAP^t.
 */
export function applySwapSubspace(
  state: StateVector,
  matrix: Matrix2,
  a: number,
  b: number,
  controls: readonly number[] = [],
): void {
  checkQubits(state, [a, b, ...controls])
  const [m0, m1, m2, m3] = matrix
  const amps = state.amplitudes
  const size = 1 << state.numQubits
  const bitA = 1 << a
  const bitB = 1 << b
  const cmask = controlMask(controls)

  for (let j = 0; j < size; j++) {
    // j has a=1, b=0 (second basis vector); its partner i has a=0, b=1 (first).
    if ((j & bitA) === 0 || (j & bitB) !== 0 || (j & cmask) !== cmask) continue
    const i = (j & ~bitA) | bitB
    const r0 = amps[2 * i]
    const i0 = amps[2 * i + 1]
    const r1 = amps[2 * j]
    const i1 = amps[2 * j + 1]
    amps[2 * i] = m0.re * r0 - m0.im * i0 + m1.re * r1 - m1.im * i1
    amps[2 * i + 1] = m0.re * i0 + m0.im * r0 + m1.re * i1 + m1.im * r1
    amps[2 * j] = m2.re * r0 - m2.im * i0 + m3.re * r1 - m3.im * i1
    amps[2 * j + 1] = m2.re * i0 + m2.im * r0 + m3.re * i1 + m3.im * r1
  }
}
