import { describe, expect, it } from 'vitest'
import { kron } from '../test/reference'
import { distinctQubits, randomInt, testRandom } from '../test/test-random'
import { applyMatrix } from './apply'
import { complex, type Complex, mul } from './complex'
import { gateMatrix, uMatrix } from './gates'
import {
  blochVector,
  blochVectors,
  type DensityMatrix,
  entanglementEntropy,
  hermitianEigenvalues,
  marginalProbabilities,
  mutualInformation,
  pairwiseMutualInformation,
  purity,
  reducedDensityMatrix,
  twoQubitDensityMatrix,
  vonNeumannEntropy,
} from './reduced'
import {
  basisState,
  cloneState,
  fromAmplitudes,
  innerProduct,
  type StateVector,
  zeroState,
} from './state-vector'

const PAULIS = (['I', 'X', 'Y', 'Z'] as const).map((id) => gateMatrix(id))

function circuitState(n: number, ops: [string, number, number[]?][]): StateVector {
  const state = zeroState(n)
  for (const [gate, target, controls] of ops) {
    applyMatrix(state, gateMatrix(gate as 'H'), target, controls ?? [])
  }
  return state
}

const bell = () =>
  circuitState(2, [
    ['H', 0],
    ['X', 1, [0]],
  ])
const ghz3 = () =>
  circuitState(3, [
    ['H', 0],
    ['X', 1, [0]],
    ['X', 2, [1]],
  ])

function randomState(n: number, random: () => number): StateVector {
  const values = Array.from({ length: 1 << n }, () => complex(random() - 0.5, random() - 0.5))
  const norm = Math.hypot(...values.flatMap((v) => [v.re, v.im]))
  return fromAmplitudes(values.map((v) => complex(v.re / norm, v.im / norm)))
}

/** ⟨ψ| P_a ⊗ Q_b |ψ⟩ computed by applying the Paulis, independent of the reduced code. */
function expectation(state: StateVector, factors: [number, number][]): number {
  const moved = cloneState(state)
  for (const [qubit, pauli] of factors) applyMatrix(moved, PAULIS[pauli] ?? PAULIS[0], qubit)
  return innerProduct(state, moved).re
}

/** tr(ρ·M) for a dense matrix M of the same size. */
function traceWith(rho: DensityMatrix, entries: readonly Complex[]): number {
  const d = 1 << rho.numQubits
  let sum = 0
  for (let r = 0; r < d; r++) {
    for (let c = 0; c < d; c++) {
      const rhoRC = complex(rho.data[2 * (r * d + c)], rho.data[2 * (r * d + c) + 1])
      sum += mul(rhoRC, entries[c * d + r] ?? complex(0)).re
    }
  }
  return sum
}

describe('reduced density matrix', () => {
  it('is a pure projector for a product state', () => {
    const state = circuitState(2, [['H', 0]]) // |0⟩ ⊗ |+⟩
    const rho = reducedDensityMatrix(state, [0])
    expect(Array.from(rho.data)).toEqual([
      expect.closeTo(0.5, 12),
      0,
      expect.closeTo(0.5, 12),
      0,
      expect.closeTo(0.5, 12),
      0,
      expect.closeTo(0.5, 12),
      0,
    ])
    expect(purity(rho)).toBeCloseTo(1, 12)
  })

  it('is maximally mixed for one half of a Bell pair', () => {
    const rho = reducedDensityMatrix(bell(), [1])
    expect(purity(rho)).toBeCloseTo(0.5, 12)
    expect(vonNeumannEntropy(rho)).toBeCloseTo(1, 10)
    const b = blochVector(rho)
    expect(Math.hypot(b.x, b.y, b.z)).toBeCloseTo(0, 12)
  })

  it('reproduces every Pauli expectation on random states (independent check)', () => {
    const random = testRandom(31)
    for (let trial = 0; trial < 20; trial++) {
      const n = 2 + (trial % 3)
      const state = randomState(n, random)
      const [a = 0, b = 1] = distinctQubits(random, n, 2)
      const rho = reducedDensityMatrix(state, [a, b])
      for (let p = 0; p < 4; p++) {
        for (let q = 0; q < 4; q++) {
          // local qubit 0 is a, local qubit 1 is b: the operator is Q_b ⊗ P_a
          const op = kron(
            { size: 2, entries: [...(PAULIS[q] ?? [])] },
            { size: 2, entries: [...(PAULIS[p] ?? [])] },
          )
          expect(traceWith(rho, op.entries)).toBeCloseTo(
            expectation(state, [
              [a, p],
              [b, q],
            ]),
            10,
          )
        }
      }
    }
  })

  it('has unit trace, is Hermitian and matches the marginal probabilities', () => {
    const random = testRandom(32)
    for (let trial = 0; trial < 10; trial++) {
      const n = 3 + (trial % 2)
      const state = randomState(n, random)
      const qubits = distinctQubits(random, n, 1 + randomInt(random, 3))
      const rho = reducedDensityMatrix(state, qubits)
      const d = 1 << qubits.length
      const marginals = marginalProbabilities(state, qubits)
      let trace = 0
      for (let r = 0; r < d; r++) {
        trace += rho.data[2 * (r * d + r)]
        expect(rho.data[2 * (r * d + r)]).toBeCloseTo(marginals[r], 12)
        for (let c = 0; c < d; c++) {
          expect(rho.data[2 * (r * d + c)]).toBeCloseTo(rho.data[2 * (c * d + r)], 12)
          expect(rho.data[2 * (r * d + c) + 1]).toBeCloseTo(-rho.data[2 * (c * d + r) + 1], 12)
        }
      }
      expect(trace).toBeCloseTo(1, 12)
    }
  })

  it('rejects invalid subsets', () => {
    expect(() => reducedDensityMatrix(bell(), [])).toThrow(RangeError)
    expect(() => reducedDensityMatrix(bell(), [0, 0])).toThrow(RangeError)
    expect(() => marginalProbabilities(bell(), [2])).toThrow(RangeError)
    expect(() => blochVector(reducedDensityMatrix(bell(), [0, 1]))).toThrow(RangeError)
  })
})

describe('Bloch vectors', () => {
  it('point along the axes for the six cardinal states', () => {
    const cases: [string, number, number, number, [string, number][]][] = [
      ['|0⟩', 0, 0, 1, []],
      ['|1⟩', 0, 0, -1, [['X', 0]]],
      ['|+⟩', 1, 0, 0, [['H', 0]]],
      [
        '|−⟩',
        -1,
        0,
        0,
        [
          ['X', 0],
          ['H', 0],
        ],
      ],
      [
        '|+i⟩',
        0,
        1,
        0,
        [
          ['H', 0],
          ['S', 0],
        ],
      ],
      [
        '|−i⟩',
        0,
        -1,
        0,
        [
          ['H', 0],
          ['Sdg', 0],
        ],
      ],
    ]
    for (const [name, x, y, z, ops] of cases) {
      const v = blochVector(reducedDensityMatrix(circuitState(1, ops), [0]))
      expect([v.x, v.y, v.z], name).toEqual([
        expect.closeTo(x, 12),
        expect.closeTo(y, 12),
        expect.closeTo(z, 12),
      ])
    }
  })

  it('match the polar angles of U(θ, φ, 0)|0⟩', () => {
    const state = zeroState(1)
    applyMatrix(state, uMatrix(1.1, 0.7, 0), 0)
    const v = blochVectors(state)[0]
    expect(v?.x).toBeCloseTo(Math.sin(1.1) * Math.cos(0.7), 12)
    expect(v?.y).toBeCloseTo(Math.sin(1.1) * Math.sin(0.7), 12)
    expect(v?.z).toBeCloseTo(Math.cos(1.1), 12)
  })

  it('agree with the reduced density matrix for every qubit', () => {
    const state = randomState(4, testRandom(33))
    blochVectors(state).forEach((v, q) => {
      const fromRho = blochVector(reducedDensityMatrix(state, [q]))
      expect(v.x).toBeCloseTo(fromRho.x, 12)
      expect(v.y).toBeCloseTo(fromRho.y, 12)
      expect(v.z).toBeCloseTo(fromRho.z, 12)
    })
  })
})

describe('entropy and correlations', () => {
  it('finds eigenvalues of Hermitian matrices', () => {
    // |+i⟩⟨+i| has complex off-diagonals and eigenvalues {0, 1}
    const rho = reducedDensityMatrix(
      circuitState(1, [
        ['H', 0],
        ['S', 0],
      ]),
      [0],
    )
    const values = hermitianEigenvalues(rho)
    expect(values).toEqual([expect.closeTo(0, 10), expect.closeTo(1, 10)])

    const random = testRandom(34)
    for (let trial = 0; trial < 10; trial++) {
      const r = reducedDensityMatrix(randomState(4, random), [0, 2])
      const eigen = hermitianEigenvalues(r)
      expect(eigen).toHaveLength(4)
      expect(eigen.reduce((s, x) => s + x, 0)).toBeCloseTo(1, 10)
      expect(eigen.reduce((s, x) => s + x * x, 0)).toBeCloseTo(purity(r), 10)
      for (const x of eigen) expect(x).toBeGreaterThan(-1e-10)
    }
  })

  it('gives textbook values for product, Bell and GHZ states', () => {
    const product = basisState(2, 0b10)
    expect(entanglementEntropy(product, [0])).toBeCloseTo(0, 10)
    expect(mutualInformation(product, 0, 1)).toBeCloseTo(0, 10)

    expect(entanglementEntropy(bell(), [0])).toBeCloseTo(1, 10)
    expect(mutualInformation(bell(), 0, 1)).toBeCloseTo(2, 10)

    const ghz = ghz3()
    expect(entanglementEntropy(ghz, [0, 1])).toBeCloseTo(1, 10)
    expect(purity(reducedDensityMatrix(ghz, [0, 1]))).toBeCloseTo(0.5, 12)
    expect(mutualInformation(ghz, 0, 2)).toBeCloseTo(1, 10)
  })

  it('builds a symmetric pairwise matrix', () => {
    // Bell pair on qubits 0 and 2, qubit 1 alone
    const state = circuitState(3, [
      ['H', 0],
      ['X', 2, [0]],
      ['H', 1],
    ])
    const mi = Array.from(pairwiseMutualInformation(state))
    expect(mi).toEqual([
      0,
      expect.closeTo(0, 10),
      expect.closeTo(2, 10),
      expect.closeTo(0, 10),
      0,
      expect.closeTo(0, 10),
      expect.closeTo(2, 10),
      expect.closeTo(0, 10),
      0,
    ])
  })

  it('computes two-qubit matrices and all pairs like the general path', () => {
    const random = testRandom(35)
    for (let trial = 0; trial < 12; trial++) {
      const n = 2 + (trial % 4)
      const state = randomState(n, random)
      const [a = 0, b = 1] = distinctQubits(random, n, 2)
      const fast = Array.from(twoQubitDensityMatrix(state, a, b).data)
      const slow = Array.from(reducedDensityMatrix(state, [a, b]).data)
      fast.forEach((x, k) => expect(x).toBeCloseTo(slow[k] ?? Number.NaN, 12))

      const pairs = pairwiseMutualInformation(state)
      for (let p = 0; p < n; p++) {
        for (let q = p + 1; q < n; q++) {
          expect(pairs[p * n + q]).toBeCloseTo(mutualInformation(state, p, q), 9)
        }
      }
    }
    expect(() => twoQubitDensityMatrix(bell(), 1, 1)).toThrow(RangeError)
  })

  it('restricts the pairwise matrix to chosen qubits, in their order', () => {
    // Bell pair on qubits 0 and 2, qubit 1 alone
    const state = circuitState(3, [
      ['H', 0],
      ['X', 2, [0]],
      ['H', 1],
    ])
    const sub = Array.from(pairwiseMutualInformation(state, [2, 0]))
    expect(sub).toEqual([0, expect.closeTo(2, 10), expect.closeTo(2, 10), 0])
    expect(() => pairwiseMutualInformation(state, [0, 3])).toThrow(RangeError)
  })
})
