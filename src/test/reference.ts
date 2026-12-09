/**
 * Slow, obviously correct reference simulator, for tests only.
 *
 * It builds full 2ⁿ × 2ⁿ operators from textbook identities and multiplies them with the state
 * vector. It deliberately shares no algorithm with the optimised engine in `src/core`, so an
 * agreement between the two is meaningful.
 *
 * Operators act on |q_{n-1} … q_1 q_0⟩ (little-endian): the full operator is
 * Op_{n-1} ⊗ … ⊗ Op_1 ⊗ Op_0.
 */
import { add, type Complex, complex, mul, ONE, scale, ZERO } from '../core/complex'
import { gateMatrix, type Matrix2 } from '../core/gates'
import { fromAmplitudes, type StateVector, toAmplitudes } from '../core/state-vector'

export interface DenseMatrix {
  readonly size: number
  /** Row-major entries. */
  readonly entries: readonly Complex[]
}

function dense(size: number, entries: Complex[]): DenseMatrix {
  return { size, entries }
}

function from2(m: Matrix2): DenseMatrix {
  return dense(2, [...m])
}

export function kron(a: DenseMatrix, b: DenseMatrix): DenseMatrix {
  const size = a.size * b.size
  const entries: Complex[] = Array.from({ length: size * size }, () => ZERO)
  for (let ar = 0; ar < a.size; ar++)
    for (let ac = 0; ac < a.size; ac++)
      for (let br = 0; br < b.size; br++)
        for (let bc = 0; bc < b.size; bc++) {
          const row = ar * b.size + br
          const col = ac * b.size + bc
          entries[row * size + col] = mul(a.entries[ar * a.size + ac], b.entries[br * b.size + bc])
        }
  return dense(size, entries)
}

function sum(a: DenseMatrix, b: DenseMatrix, factor = 1): DenseMatrix {
  return dense(
    a.size,
    a.entries.map((x, k) => add(x, scale(b.entries[k], factor))),
  )
}

/** ⊗ of one 2×2 factor per qubit; qubits without an entry get the identity. */
function tensor(numQubits: number, factors: ReadonlyMap<number, Matrix2>): DenseMatrix {
  let result = dense(1, [ONE])
  for (let q = numQubits - 1; q >= 0; q--) {
    result = kron(result, from2(factors.get(q) ?? gateMatrix('I')))
  }
  return result
}

const P1: Matrix2 = [ZERO, ZERO, ZERO, ONE] // |1⟩⟨1|

/** Full operator of a controlled single-qubit gate: I − Π⊗I + Π⊗U, Π = ⊗ |1⟩⟨1| on controls. */
export function controlledOperator(
  numQubits: number,
  matrix: Matrix2,
  target: number,
  controls: readonly number[] = [],
): DenseMatrix {
  const projector = new Map(controls.map((c) => [c, P1] as const))
  const withGate = new Map(projector).set(target, matrix)
  const identity = tensor(numQubits, new Map())
  return sum(sum(identity, tensor(numQubits, projector), -1), tensor(numQubits, withGate))
}

/** SWAP = (I⊗I + X⊗X + Y⊗Y + Z⊗Z) / 2, optionally controlled. */
export function swapOperator(
  numQubits: number,
  a: number,
  b: number,
  controls: readonly number[] = [],
): DenseMatrix {
  const projector = new Map(controls.map((c) => [c, P1] as const))
  let swap = dense(
    1 << numQubits,
    Array.from({ length: 1 << (2 * numQubits) }, () => ZERO),
  )
  for (const pauli of ['I', 'X', 'Y', 'Z'] as const) {
    const m = gateMatrix(pauli)
    swap = sum(swap, tensor(numQubits, new Map(projector).set(a, m).set(b, m)), 0.5)
  }
  const identity = tensor(numQubits, new Map())
  return sum(sum(identity, tensor(numQubits, projector), -1), swap)
}

export function applyDense(op: DenseMatrix, state: StateVector): StateVector {
  const input = toAmplitudes(state)
  const output: Complex[] = []
  for (let row = 0; row < op.size; row++) {
    let acc = complex(0)
    for (let col = 0; col < op.size; col++) {
      acc = add(acc, mul(op.entries[row * op.size + col], input[col]))
    }
    output.push(acc)
  }
  return fromAmplitudes(output)
}
