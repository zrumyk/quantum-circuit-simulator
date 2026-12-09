import { abs2, type Complex, complex, EPSILON } from './complex'

/**
 * The state of an n-qubit register: 2ⁿ complex amplitudes.
 *
 * Amplitudes are stored interleaved in one `Float64Array` of length 2ⁿ⁺¹:
 * `[re₀, im₀, re₁, im₁, …]`. Basis-state indices are little-endian: qubit 0 is the least
 * significant bit, so the index of |q₂q₁q₀⟩ is q₀ + 2·q₁ + 4·q₂.
 */
export interface StateVector {
  readonly numQubits: number
  readonly amplitudes: Float64Array
}

/** Hard limit of the engine. 24 qubits take 256 MiB per state vector. */
export const MAX_QUBITS = 24

export function assertQubitCount(numQubits: number): void {
  if (!Number.isInteger(numQubits) || numQubits < 1 || numQubits > MAX_QUBITS) {
    throw new RangeError(
      `Qubit count must be an integer from 1 to ${MAX_QUBITS}, got ${String(numQubits)}`,
    )
  }
}

/** Number of basis states, 2ⁿ. */
export function dimension(state: StateVector): number {
  return 1 << state.numQubits
}

/** The computational basis state |index⟩. */
export function basisState(numQubits: number, index = 0): StateVector {
  assertQubitCount(numQubits)
  const size = 1 << numQubits
  if (!Number.isInteger(index) || index < 0 || index >= size) {
    throw new RangeError(`Basis index must be from 0 to ${size - 1}, got ${String(index)}`)
  }
  const amplitudes = new Float64Array(2 * size)
  amplitudes[2 * index] = 1
  return { numQubits, amplitudes }
}

/** The all-zero state |0…0⟩, the usual starting point of a circuit. */
export function zeroState(numQubits: number): StateVector {
  return basisState(numQubits, 0)
}

/** Builds a state from explicit amplitudes. They are copied, not normalised. */
export function fromAmplitudes(values: readonly Complex[]): StateVector {
  const size = values.length
  const numQubits = Math.log2(size)
  if (!Number.isInteger(numQubits)) {
    throw new RangeError(`Amplitude count must be a power of two, got ${size}`)
  }
  assertQubitCount(numQubits)
  const amplitudes = new Float64Array(2 * size)
  values.forEach((value, index) => {
    amplitudes[2 * index] = value.re
    amplitudes[2 * index + 1] = value.im
  })
  return { numQubits, amplitudes }
}

export function cloneState(state: StateVector): StateVector {
  return { numQubits: state.numQubits, amplitudes: state.amplitudes.slice() }
}

export function amplitude(state: StateVector, index: number): Complex {
  return complex(state.amplitudes[2 * index], state.amplitudes[2 * index + 1])
}

export function toAmplitudes(state: StateVector): Complex[] {
  const result: Complex[] = []
  const size = dimension(state)
  for (let index = 0; index < size; index++) result.push(amplitude(state, index))
  return result
}

/** Born-rule probability of every basis state. */
export function probabilities(state: StateVector): Float64Array {
  const size = dimension(state)
  const result = new Float64Array(size)
  const amps = state.amplitudes
  for (let index = 0; index < size; index++) {
    const re = amps[2 * index]
    const im = amps[2 * index + 1]
    result[index] = re * re + im * im
  }
  return result
}

/** Squared norm Σ|aᵢ|². Equals 1 for a valid state. */
export function normSquared(state: StateVector): number {
  let total = 0
  for (const p of probabilities(state)) total += p
  return total
}

export function isNormalized(state: StateVector, tolerance = 1e-9): boolean {
  return Math.abs(normSquared(state) - 1) <= tolerance
}

/** Rescales the state in place to unit norm. Throws for the zero vector. */
export function normalize(state: StateVector): void {
  const norm = Math.sqrt(normSquared(state))
  if (norm < EPSILON) throw new RangeError('Cannot normalise the zero vector')
  const amps = state.amplitudes
  for (let k = 0; k < amps.length; k++) amps[k] = amps[k] / norm
}

/** Inner product ⟨a|b⟩. */
export function innerProduct(a: StateVector, b: StateVector): Complex {
  if (a.numQubits !== b.numQubits) throw new RangeError('States have different qubit counts')
  let re = 0
  let im = 0
  const x = a.amplitudes
  const y = b.amplitudes
  for (let k = 0; k < x.length; k += 2) {
    const ar = x[k]
    const ai = -x[k + 1]
    const br = y[k]
    const bi = y[k + 1]
    re += ar * br - ai * bi
    im += ar * bi + ai * br
  }
  return complex(re, im)
}

/** |⟨a|b⟩|²: 1 when the states are equal up to a global phase. */
export function fidelity(a: StateVector, b: StateVector): number {
  return abs2(innerProduct(a, b))
}

/** Bit string of a basis index, most significant qubit first, e.g. index 1 of 3 qubits → "001". */
export function basisLabel(index: number, numQubits: number): string {
  return index.toString(2).padStart(numQubits, '0')
}
