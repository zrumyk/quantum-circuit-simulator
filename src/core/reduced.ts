import { dimension, type StateVector } from './state-vector'

/**
 * Views of a subset of qubits.
 *
 * A subset of entangled qubits has no state vector of its own. Its honest description is the
 * reduced density matrix ρ_A = tr_B |ψ⟩⟨ψ|, from which come marginal probabilities, Bloch
 * vectors, purity and entropies. These are what the visualisation shows for parts of a register.
 */

export interface DensityMatrix {
  readonly numQubits: number
  /** Row-major d×d matrix, d = 2^numQubits, interleaved re/im. */
  readonly data: Float64Array
}

export interface BlochVector {
  readonly x: number
  readonly y: number
  readonly z: number
}

function checkSubset(state: StateVector, qubits: readonly number[]): void {
  if (qubits.length === 0) throw new RangeError('Select at least one qubit')
  const seen = new Set<number>()
  for (const q of qubits) {
    if (!Number.isInteger(q) || q < 0 || q >= state.numQubits) {
      throw new RangeError(`Qubit ${String(q)} is outside 0…${state.numQubits - 1}`)
    }
    if (seen.has(q)) throw new RangeError(`Qubit ${q} is listed more than once`)
    seen.add(q)
  }
}

/** Full-register offset of each local basis index; local bit j is `qubits[j]`. */
function localOffsets(qubits: readonly number[]): Int32Array {
  const offsets = new Int32Array(1 << qubits.length)
  for (let l = 0; l < offsets.length; l++) {
    let offset = 0
    for (let j = 0; j < qubits.length; j++) if ((l >> j) & 1) offset |= 1 << qubits[j]
    offsets[l] = offset
  }
  return offsets
}

/**
 * Reduced density matrix of `qubits`, tracing out the rest. Local index bit j corresponds to
 * `qubits[j]`, so `[a, b]` is ordered little-endian like the full register.
 * Cost O(2ⁿ⁺ᵏ) for k kept qubits.
 */
export function reducedDensityMatrix(state: StateVector, qubits: readonly number[]): DensityMatrix {
  checkSubset(state, qubits)
  const amps = state.amplitudes
  const offsets = localOffsets(qubits)
  const d = offsets.length
  const data = new Float64Array(2 * d * d)
  let keptMask = 0
  for (const q of qubits) keptMask |= 1 << q

  const size = dimension(state)
  for (let base = 0; base < size; base++) {
    if ((base & keptMask) !== 0) continue
    for (let r = 0; r < d; r++) {
      const i = base | offsets[r]
      const ar = amps[2 * i]
      const ai = amps[2 * i + 1]
      if (ar === 0 && ai === 0) continue
      for (let c = 0; c < d; c++) {
        const j = base | offsets[c]
        const br = amps[2 * j]
        const bi = amps[2 * j + 1]
        // ψ_i · conj(ψ_j)
        data[2 * (r * d + c)] += ar * br + ai * bi
        data[2 * (r * d + c) + 1] += ai * br - ar * bi
      }
    }
  }
  return { numQubits: qubits.length, data }
}

/** Probability distribution over the local basis states of `qubits` (the diagonal of ρ_A). */
export function marginalProbabilities(state: StateVector, qubits: readonly number[]): Float64Array {
  checkSubset(state, qubits)
  const amps = state.amplitudes
  const result = new Float64Array(1 << qubits.length)
  const size = dimension(state)
  for (let i = 0; i < size; i++) {
    const p = amps[2 * i] * amps[2 * i] + amps[2 * i + 1] * amps[2 * i + 1]
    if (p === 0) continue
    let local = 0
    for (let j = 0; j < qubits.length; j++) local |= ((i >> qubits[j]) & 1) << j
    result[local] += p
  }
  return result
}

/** Bloch vector of a one-qubit density matrix: ρ = (I + xX + yY + zZ) / 2. */
export function blochVector(rho: DensityMatrix): BlochVector {
  if (rho.numQubits !== 1) throw new RangeError('A Bloch vector needs a one-qubit density matrix')
  const [r00, , r01re, r01im, , , r11] = rho.data
  return { x: 2 * r01re, y: -2 * r01im, z: r00 - r11 }
}

/** Bloch vectors of every qubit in one O(n·2ⁿ) pass. Index = qubit. */
export function blochVectors(state: StateVector): BlochVector[] {
  const amps = state.amplitudes
  const result: BlochVector[] = []
  for (let q = 0; q < state.numQubits; q++) {
    const bit = 1 << q
    let p0 = 0
    let p1 = 0
    let cre = 0
    let cim = 0
    const size = dimension(state)
    for (let i = 0; i < size; i++) {
      if ((i & bit) !== 0) continue
      const j = i | bit
      const ar = amps[2 * i]
      const ai = amps[2 * i + 1]
      const br = amps[2 * j]
      const bi = amps[2 * j + 1]
      p0 += ar * ar + ai * ai
      p1 += br * br + bi * bi
      // ρ01 = Σ ψ_i · conj(ψ_j)
      cre += ar * br + ai * bi
      cim += ai * br - ar * bi
    }
    result.push({ x: 2 * cre, y: -2 * cim, z: p0 - p1 })
  }
  return result
}

/** tr ρ²: 1 for a pure state, 1/d for the maximally mixed state. */
export function purity(rho: DensityMatrix): number {
  let sum = 0
  for (const value of rho.data) sum += value * value
  return sum
}

/**
 * Eigenvalues of a Hermitian matrix, ascending. ρ = A + iB is embedded as the real symmetric
 * matrix [[A, −B], [B, A]], which has every eigenvalue of ρ twice; cyclic Jacobi rotations
 * diagonalise it. Meant for small matrices (one or two qubits).
 */
export function hermitianEigenvalues(rho: DensityMatrix): number[] {
  const d = 1 << rho.numQubits
  const n = 2 * d
  const m = new Float64Array(n * n)
  for (let r = 0; r < d; r++) {
    for (let c = 0; c < d; c++) {
      const re = rho.data[2 * (r * d + c)]
      const im = rho.data[2 * (r * d + c) + 1]
      m[r * n + c] = re
      m[(r + d) * n + (c + d)] = re
      m[r * n + (c + d)] = -im
      m[(r + d) * n + c] = im
    }
  }

  for (let sweep = 0; sweep < 100; sweep++) {
    let off = 0
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += m[p * n + q] ** 2
    if (off < 1e-24) break
    for (let p = 0; p < n; p++) {
      for (let q = p + 1; q < n; q++) {
        const apq = m[p * n + q]
        if (Math.abs(apq) < 1e-300) continue
        const theta = (m[q * n + q] - m[p * n + p]) / (2 * apq)
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1))
        const c = 1 / Math.sqrt(t * t + 1)
        const s = t * c
        for (let k = 0; k < n; k++) {
          const mkp = m[k * n + p]
          const mkq = m[k * n + q]
          m[k * n + p] = c * mkp - s * mkq
          m[k * n + q] = s * mkp + c * mkq
        }
        for (let k = 0; k < n; k++) {
          const mpk = m[p * n + k]
          const mqk = m[q * n + k]
          m[p * n + k] = c * mpk - s * mqk
          m[q * n + k] = s * mpk + c * mqk
        }
      }
    }
  }

  const doubled = Array.from({ length: n }, (_, k) => m[k * n + k]).toSorted((a, b) => a - b)
  // Each eigenvalue appears twice in the embedding; keep one of each pair.
  return doubled.filter((_, k) => k % 2 === 0)
}

/** Von Neumann entropy −tr ρ log₂ ρ in bits: 0 for a pure state, k for k maximally mixed qubits. */
export function vonNeumannEntropy(rho: DensityMatrix): number {
  let entropy = 0
  for (const lambda of hermitianEigenvalues(rho)) {
    if (lambda > 1e-12) entropy -= lambda * Math.log2(lambda)
  }
  return Math.max(0, entropy)
}

/**
 * Entanglement entropy of `qubits` with the rest of the register, for a pure global state:
 * S(ρ_A). 0 means the subset is not entangled with the rest.
 */
export function entanglementEntropy(state: StateVector, qubits: readonly number[]): number {
  return vonNeumannEntropy(reducedDensityMatrix(state, qubits))
}

/**
 * Quantum mutual information I(a:b) = S(a) + S(b) − S(ab), in bits (0…2). It measures all
 * correlations between two qubits, quantum and classical: a GHZ pair scores 1 without being
 * entangled with each other, a Bell pair scores 2.
 */
export function mutualInformation(state: StateVector, a: number, b: number): number {
  const value =
    entanglementEntropy(state, [a]) +
    entanglementEntropy(state, [b]) -
    entanglementEntropy(state, [a, b])
  return Math.max(0, value)
}

/**
 * Two-qubit reduced density matrix ρ_ab (local bit 0 = a, bit 1 = b), equal to
 * `reducedDensityMatrix(state, [a, b])` but in one tight O(2ⁿ) loop that computes only the
 * upper triangle. Used for all-pairs views, which need it n(n−1)/2 times.
 */
export function twoQubitDensityMatrix(state: StateVector, a: number, b: number): DensityMatrix {
  checkSubset(state, [a, b])
  const amps = state.amplitudes
  const lo = Math.min(a, b)
  const hi = Math.max(a, b)
  const loMask = (1 << lo) - 1
  const hiMask = (1 << hi) - 1
  const oa = 1 << a
  const ob = 1 << b
  // Accumulators: diagonal p0…p3 and the upper off-diagonal entries ρ01, ρ02, ρ03, ρ12, ρ13, ρ23.
  let p0 = 0
  let p1 = 0
  let p2 = 0
  let p3 = 0
  let r01 = 0
  let i01 = 0
  let r02 = 0
  let i02 = 0
  let r03 = 0
  let i03 = 0
  let r12 = 0
  let i12 = 0
  let r13 = 0
  let i13 = 0
  let r23 = 0
  let i23 = 0

  const count = dimension(state) >> 2
  for (let k = 0; k < count; k++) {
    // Insert zero bits at positions lo and hi.
    const x = ((k >> lo) << (lo + 1)) | (k & loMask)
    const base = ((x >> hi) << (hi + 1)) | (x & hiMask)
    const j0 = 2 * base
    const j1 = 2 * (base | oa)
    const j2 = 2 * (base | ob)
    const j3 = 2 * (base | oa | ob)
    const ar = amps[j0]
    const ai = amps[j0 + 1]
    const br = amps[j1]
    const bi = amps[j1 + 1]
    const cr = amps[j2]
    const ci = amps[j2 + 1]
    const dr = amps[j3]
    const di = amps[j3 + 1]
    p0 += ar * ar + ai * ai
    p1 += br * br + bi * bi
    p2 += cr * cr + ci * ci
    p3 += dr * dr + di * di
    // ρ_rc += ψ_r · conj(ψ_c)
    r01 += ar * br + ai * bi
    i01 += ai * br - ar * bi
    r02 += ar * cr + ai * ci
    i02 += ai * cr - ar * ci
    r03 += ar * dr + ai * di
    i03 += ai * dr - ar * di
    r12 += br * cr + bi * ci
    i12 += bi * cr - br * ci
    r13 += br * dr + bi * di
    i13 += bi * dr - br * di
    r23 += cr * dr + ci * di
    i23 += ci * dr - cr * di
  }

  // prettier-ignore
  const data = new Float64Array([
    p0, 0, r01, i01, r02, i02, r03, i03,
    r01, -i01, p1, 0, r12, i12, r13, i13,
    r02, -i02, r12, -i12, p2, 0, r23, i23,
    r03, -i03, r13, -i13, r23, -i23, p3, 0,
  ])
  return { numQubits: 2, data }
}

/** Binary entropy of a qubit from the length of its Bloch vector: eigenvalues (1 ± |r|) / 2. */
function entropyFromBloch(v: BlochVector): number {
  const r = Math.min(1, Math.hypot(v.x, v.y, v.z))
  let entropy = 0
  for (const lambda of [(1 + r) / 2, (1 - r) / 2]) {
    if (lambda > 1e-12) entropy -= lambda * Math.log2(lambda)
  }
  return entropy
}

/**
 * Mutual information of every pair of `qubits` (all qubits by default), as a symmetric k×k matrix
 * indexed by position in `qubits`, with zeros on the diagonal.
 * O(k²·2ⁿ): compute it on request (for example for the visible qubits), not on every frame.
 */
export function pairwiseMutualInformation(
  state: StateVector,
  qubits: readonly number[] = Array.from({ length: state.numQubits }, (_, q) => q),
): Float64Array {
  checkSubset(state, qubits)
  const k = qubits.length
  const result = new Float64Array(k * k)
  const bloch = blochVectors(state)
  const single = qubits.map((q) => entropyFromBloch(bloch[q] as BlochVector))
  for (let i = 0; i < k; i++) {
    for (let j = i + 1; j < k; j++) {
      const joint = vonNeumannEntropy(twoQubitDensityMatrix(state, qubits[i], qubits[j]))
      const value = Math.max(0, single[i] + single[j] - joint)
      result[i * k + j] = value
      result[j * k + i] = value
    }
  }
  return result
}
