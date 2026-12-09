import { assertValidCircuit, type Circuit } from '../core/circuit'
import { interpolateColumn } from '../core/interpolate'
import { sampleCounts } from '../core/measure'
import { createRandom, randomSeed } from '../core/random'
import { blochVectors, marginalProbabilities, pairwiseMutualInformation } from '../core/reduced'
import {
  canSampleAtEnd,
  countArrays,
  MAX_SHOTS,
  projectOutcome,
  readoutQubits,
  withoutMeasurements,
} from '../core/shots'
import { applyOperation, type MeasurementRecord } from '../core/simulator'
import { type StateVector, zeroState } from '../core/state-vector'
import {
  type ColumnSummary,
  MAX_MARGINAL_QUBITS,
  type ShotsResult,
  type TransitionFrames,
  type WorkerRequest,
  type WorkerResponse,
} from './protocol'
import { summarizeState, topOutcomes } from './summary'

/** Most frames one transition may ask for. */
export const MAX_FRAMES = 120

/**
 * Samples the transition through `column` of a circuit from the state before it.
 * Tracks the amplitudes of the basis states likely before or after the column.
 */
export function transitionFrames(
  before: StateVector,
  column: Circuit['columns'][number],
  columnIndex: number,
  count: number,
): TransitionFrames {
  const n = before.numQubits
  const after = interpolateColumn(before, column, 1)
  const tracked = new Set<number>([...topOutcomes(before).indices, ...topOutcomes(after).indices])
  const indices = Uint32Array.from([...tracked].toSorted((a, b) => a - b))
  const m = indices.length
  const bloch = new Float64Array((count + 1) * 3 * n)
  const amplitudes = new Float64Array((count + 1) * 2 * m)
  for (let k = 0; k <= count; k++) {
    const state =
      k === 0 ? before : k === count ? after : interpolateColumn(before, column, k / count)
    blochVectors(state).forEach((v, q) => {
      const at = 3 * (k * n + q)
      bloch[at] = v.x
      bloch[at + 1] = v.y
      bloch[at + 2] = v.z
    })
    indices.forEach((index, j) => {
      amplitudes[2 * (k * m + j)] = state.amplitudes[2 * index]
      amplitudes[2 * (k * m + j) + 1] = state.amplitudes[2 * index + 1]
    })
  }
  return { column: columnIndex, count, numQubits: n, bloch, indices, amplitudes }
}

/**
 * Request handling for the simulation worker, kept free of worker globals so it can be tested
 * directly and also run on the main thread as a fallback.
 *
 * Long jobs yield to the event loop between columns every few milliseconds, so a newer `run` or
 * a `cancel` message can arrive and stop them. A newer `run` supersedes the previous one.
 */

/** How long a job may run before it yields to let new messages in. */
const YIELD_EVERY_MS = 8

class Cancelled extends Error {}

type Post = (response: WorkerResponse) => void

/** Yields to the event loop via a MessageChannel, which avoids the setTimeout clamp. */
function createYield(): { yieldNow: () => Promise<void>; close: () => void } {
  if (typeof MessageChannel === 'undefined') {
    return { yieldNow: () => new Promise((resolve) => setTimeout(resolve, 0)), close: () => {} }
  }
  const channel = new MessageChannel()
  const queue: (() => void)[] = []
  channel.port1.addEventListener('message', () => queue.shift()?.())
  channel.port1.start()
  return {
    yieldNow: () =>
      new Promise((resolve) => {
        queue.push(resolve)
        channel.port2.postMessage(null)
      }),
    close: () => {
      channel.port1.close()
      channel.port2.close()
    },
  }
}

export interface Engine {
  handle(request: WorkerRequest): Promise<void>
  /** Releases the yield channel. */
  close(): void
}

export function createEngine(post: Post, now: () => number = () => performance.now()): Engine {
  let latestRun = -1
  const cancelled = new Set<number>()
  const { yieldNow, close } = createYield()

  /**
   * Simulates `circuit` up to and including `lastColumn`, calling `onColumn` after the initial
   * state and every column. Yields periodically and throws `Cancelled` when told to stop.
   */
  async function simulate(
    circuit: Circuit,
    seed: number,
    lastColumn: number,
    shouldStop: () => boolean,
    onColumn: (column: number, state: StateVector, measurements: MeasurementRecord[]) => void,
  ): Promise<StateVector> {
    assertValidCircuit(circuit)
    if (!Number.isInteger(lastColumn) || lastColumn < -1 || lastColumn >= circuit.columns.length) {
      throw new RangeError(
        `Column ${String(lastColumn)} is outside −1…${circuit.columns.length - 1}`,
      )
    }
    const random = createRandom(seed)
    const state = zeroState(circuit.numQubits)
    onColumn(-1, state, [])
    let lastYield = now()

    for (let c = 0; c <= lastColumn; c++) {
      const measurements: MeasurementRecord[] = []
      for (const op of circuit.columns[c] ?? []) {
        const result = applyOperation(state, op, random)
        if (result && op.kind === 'measure') {
          measurements.push({ column: c, qubit: op.target, ...result })
        }
      }
      onColumn(c, state, measurements)
      if (now() - lastYield >= YIELD_EVERY_MS) {
        await yieldNow()
        lastYield = now()
      }
      if (shouldStop()) throw new Cancelled()
    }
    return state
  }

  /** Runs `shots` shots: one simulation and sampling when possible, otherwise one per shot. */
  async function runShots(
    circuit: Circuit,
    seed: number,
    shots: number,
    shouldStop: () => boolean,
  ): Promise<ShotsResult> {
    if (!Number.isInteger(shots) || shots < 1 || shots > MAX_SHOTS) {
      throw new RangeError(`Shot count must be 1…${MAX_SHOTS}`)
    }
    const start = now()
    const qubits = readoutQubits(circuit)
    const counts = new Map<number, number>()
    const sampledAtEnd = canSampleAtEnd(circuit)
    if (sampledAtEnd) {
      const plain = withoutMeasurements(circuit)
      const final = await simulate(plain, seed, plain.columns.length - 1, shouldStop, () => {})
      // A separate stream for sampling, derived from the seed.
      for (const [index, count] of sampleCounts(final, shots, createRandom(seed ^ 0x5bd1e995))) {
        const value = projectOutcome(index, qubits)
        counts.set(value, (counts.get(value) ?? 0) + count)
      }
    } else {
      const random = createRandom(seed)
      let lastYield = now()
      for (let shot = 0; shot < shots; shot++) {
        const state = zeroState(circuit.numQubits)
        const bits = new Map<number, 0 | 1>()
        for (const column of circuit.columns) {
          for (const op of column) {
            const result = applyOperation(state, op, random)
            if (result && op.kind === 'measure') bits.set(op.target, result.outcome)
          }
          if (now() - lastYield >= YIELD_EVERY_MS) {
            await yieldNow()
            lastYield = now()
            if (shouldStop()) throw new Cancelled()
          }
        }
        let value = 0
        qubits.forEach((q, j) => {
          if (bits.get(q) === 1) value |= 1 << j
        })
        counts.set(value >>> 0, (counts.get(value >>> 0) ?? 0) + 1)
      }
    }
    return {
      shots,
      seed,
      qubits,
      ...countArrays(counts),
      sampledAtEnd,
      durationMs: now() - start,
    }
  }

  async function handle(request: WorkerRequest): Promise<void> {
    if (request.type === 'cancel') {
      cancelled.add(request.id)
      return
    }
    const { id } = request
    const stopped = () => cancelled.has(id) || (request.type === 'run' && latestRun !== id)
    try {
      switch (request.type) {
        case 'run': {
          latestRun = id
          const seed = request.seed ?? randomSeed()
          const start = now()
          const columns: ColumnSummary[] = []
          await simulate(
            request.circuit,
            seed,
            request.circuit.columns.length - 1,
            stopped,
            (column, state, measurements) =>
              columns.push(summarizeState(state, column, measurements)),
          )
          const result = {
            numQubits: request.circuit.numQubits,
            seed,
            columns,
            durationMs: now() - start,
          }
          post({ type: 'run', id, result })
          break
        }
        case 'state': {
          const state = await simulate(
            request.circuit,
            request.seed,
            request.column,
            stopped,
            () => {},
          )
          post({ type: 'state', id, amplitudes: state.amplitudes })
          break
        }
        case 'pairwise': {
          const state = await simulate(
            request.circuit,
            request.seed,
            request.column,
            stopped,
            () => {},
          )
          if (stopped()) throw new Cancelled()
          post({ type: 'pairwise', id, matrix: pairwiseMutualInformation(state, request.qubits) })
          break
        }
        case 'frames': {
          const { circuit, column } = request
          const count = Math.trunc(request.count)
          if (!(count >= 1 && count <= MAX_FRAMES)) {
            throw new RangeError(`Frame count must be 1…${MAX_FRAMES}`)
          }
          if (!Number.isInteger(column) || column < 0 || column >= circuit.columns.length) {
            throw new RangeError(`Column ${String(column)} is outside the circuit`)
          }
          const before = await simulate(circuit, request.seed, column - 1, stopped, () => {})
          if (stopped()) throw new Cancelled()
          const frames = transitionFrames(before, circuit.columns[column] ?? [], column, count)
          post({ type: 'frames', id, frames })
          break
        }
        case 'subset': {
          const state = await simulate(
            request.circuit,
            request.seed,
            request.column,
            stopped,
            () => {},
          )
          if (stopped()) throw new Cancelled()
          const { qubits } = request
          post({
            type: 'subset',
            id,
            subset: {
              column: request.column,
              qubits: [...qubits],
              marginals:
                qubits.length <= MAX_MARGINAL_QUBITS
                  ? marginalProbabilities(state, qubits)
                  : new Float64Array(0),
              pairwise: pairwiseMutualInformation(state, qubits),
            },
          })
          break
        }
        case 'shots': {
          post({
            type: 'shots',
            id,
            shots: await runShots(request.circuit, request.seed, request.shots, stopped),
          })
          break
        }
      }
    } catch (error) {
      if (error instanceof Cancelled) post({ type: 'cancelled', id })
      else
        post({ type: 'error', id, message: error instanceof Error ? error.message : String(error) })
    } finally {
      cancelled.delete(id)
    }
  }

  return { handle, close }
}
