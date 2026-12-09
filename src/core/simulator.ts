import { applyMatrix, applySwap } from './apply'
import { assertValidCircuit, type Circuit, type Operation } from './circuit'
import { gateMatrix } from './gates'
import { measureQubit } from './measure'
import { createRandom, type Random, randomSeed } from './random'
import { cloneState, type StateVector, zeroState } from './state-vector'

export interface MeasurementRecord {
  readonly column: number
  readonly qubit: number
  readonly outcome: 0 | 1
  /** Probability of this outcome at the moment of measurement. */
  readonly probability: number
}

export interface RunOptions {
  /** Seed for measurement randomness. A random seed is chosen (and returned) when omitted. */
  readonly seed?: number
  /** Starting state; |0…0⟩ by default. It is copied, never modified. */
  readonly initialState?: StateVector
  /**
   * Keep a copy of the state after every column. Costs 2ⁿ⁺⁴ bytes per column (16 MiB per column
   * at 20 qubits), so large circuits should use `onColumn` to extract only what they need.
   */
  readonly snapshots?: boolean
  /**
   * Called with the initial state (column -1) and after every column. The state is live: read
   * it, do not keep or modify it.
   */
  readonly onColumn?: (column: number, state: StateVector) => void
}

export interface RunResult {
  readonly state: StateVector
  /** `snapshots[0]` is the initial state, `snapshots[k]` the state after column k−1. */
  readonly snapshots: readonly StateVector[]
  readonly measurements: readonly MeasurementRecord[]
  readonly seed: number
}

/** Applies one operation in place. Returns the measurement outcome for measure operations. */
export function applyOperation(
  state: StateVector,
  op: Operation,
  random: Random,
): { outcome: 0 | 1; probability: number } | undefined {
  switch (op.kind) {
    case 'gate':
      applyMatrix(state, gateMatrix(op.gate, op.params ?? []), op.target, op.controls ?? [])
      return undefined
    case 'swap':
      applySwap(state, op.targets[0], op.targets[1], op.controls ?? [])
      return undefined
    case 'measure':
      return measureQubit(state, op.target, random)
  }
}

/** Runs a whole circuit and returns the final state, optional snapshots and measurements. */
export function runCircuit(circuit: Circuit, options: RunOptions = {}): RunResult {
  assertValidCircuit(circuit)
  const seed = options.seed ?? randomSeed()
  const random = createRandom(seed)

  let state: StateVector
  if (options.initialState) {
    if (options.initialState.numQubits !== circuit.numQubits) {
      throw new RangeError('Initial state and circuit have different qubit counts')
    }
    state = cloneState(options.initialState)
  } else {
    state = zeroState(circuit.numQubits)
  }

  const snapshots: StateVector[] = []
  const measurements: MeasurementRecord[] = []
  if (options.snapshots) snapshots.push(cloneState(state))
  options.onColumn?.(-1, state)

  circuit.columns.forEach((column, c) => {
    for (const op of column) {
      const result = applyOperation(state, op, random)
      if (result && op.kind === 'measure')
        measurements.push({ column: c, qubit: op.target, ...result })
    }
    if (options.snapshots) snapshots.push(cloneState(state))
    options.onColumn?.(c, state)
  })

  return { state, snapshots, measurements, seed }
}
