/**
 * Engine benchmarks at 10, 15 and 20 qubits. Run with `npm run bench`; the numbers in
 * docs/ARCHITECTURE.md come from here.
 */
import { test } from 'vitest'
import { applyMatrix } from '../src/core/apply'
import type { Circuit, Operation } from '../src/core/circuit'
import { gateMatrix } from '../src/core/gates'
import { matrixPower } from '../src/core/interpolate'
import { blochVectors, pairwiseMutualInformation } from '../src/core/reduced'
import { runCircuit } from '../src/core/simulator'
import { summarizeState } from '../src/worker/summary'

const SIZES = [10, 15, 20] as const

/** One layer: Ry on every qubit, then a CNOT ladder; ten layers make a 20-column circuit. */
function layeredCircuit(numQubits: number, layers: number): Circuit {
  const columns: Operation[][] = []
  for (let layer = 0; layer < layers; layer++) {
    columns.push(
      Array.from({ length: numQubits }, (_, q) => ({
        kind: 'gate' as const,
        gate: 'RY' as const,
        target: q,
        params: [0.3 + 0.1 * q + layer],
      })),
    )
    columns.push(
      Array.from({ length: numQubits >> 1 }, (_, k) => ({
        kind: 'gate' as const,
        gate: 'X' as const,
        target: 2 * k + 1,
        controls: [2 * k],
      })),
    )
  }
  return { numQubits, columns }
}

function entangledState(numQubits: number) {
  return runCircuit(layeredCircuit(numQubits, 3), { seed: 1 }).state
}

const H = gateMatrix('H')
const HALF_H = matrixPower(H, 0.5)

const FAST = { time: 300, warmupTime: 50 }
const HEAVY = { iterations: 3, time: 0, warmupIterations: 1, warmupTime: 0 }

for (const n of SIZES) {
  test(`${n} qubits`, { timeout: 120_000 }, async ({ bench }) => {
    const state = entangledState(n)
    const circuit = layeredCircuit(n, 10)
    const cnot = gateMatrix('X')

    await bench('one gate (H)', () => applyMatrix(state, H, n >> 1)).run(FAST)
    await bench('one controlled gate (CNOT)', () => applyMatrix(state, cnot, 0, [n - 1])).run(FAST)
    await bench('one gate raised to t = 0.5', () => applyMatrix(state, HALF_H, 0)).run(FAST)
    await bench('Bloch vectors of all qubits', () => blochVectors(state)).run(FAST)
    await bench('column summary (worker)', () => summarizeState(state, 0, [])).run(FAST)
    await bench(`run a 20-column circuit (${n * 15} gates)`, () =>
      runCircuit(circuit, { seed: 1 }),
    ).run(HEAVY)
    await bench('pairwise mutual information, all pairs', () =>
      pairwiseMutualInformation(state),
    ).run(HEAVY)
  })
}
