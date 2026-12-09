import { assertValidCircuit, type Circuit } from '../core/circuit'
import { createRandom, randomSeed } from '../core/random'
import { pairwiseMutualInformation } from '../core/reduced'
import { applyOperation, type MeasurementRecord } from '../core/simulator'
import { type StateVector, zeroState } from '../core/state-vector'
import type { ColumnSummary, WorkerRequest, WorkerResponse } from './protocol'
import { summarizeState } from './summary'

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
