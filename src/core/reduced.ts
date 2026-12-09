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

  for (let base = 0; base < dimension(state); base++) {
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
  for (let i = 0; i < dimension(state); i++) {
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
    for (let i = 0; i < dimension(state); i++) {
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

/** Mutual information of every pair, as a symmetric n×n matrix with zeros on the diagonal. */
export function pairwiseMutualInformation(state: StateVector): Float64Array {
  const n = state.numQubits
  const result = new Float64Array(n * n)
  const single = Array.from({ length: n }, (_, q) => entanglementEntropy(state, [q]))
  for (let a = 0; a < n; a++) {
    for (let b = a + 1; b < n; b++) {
      const value = Math.max(0, single[a] + single[b] - entanglementEntropy(state, [a, b]))
      result[a * n + b] = value
      result[b * n + a] = value
    }
  }
  return result
}
