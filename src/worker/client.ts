import type { Circuit } from '../core/circuit'
import type { StateVector } from '../core/state-vector'
import { createEngine } from './engine'
import type {
  RunSummary,
  ShotsResult,
  SubsetSummary,
  TransitionFrames,
  WorkerRequest,
  WorkerResponse,
} from './protocol'

/** A request in flight: its id (for `cancel`) and the eventual result. */
export interface Job<T> {
  readonly id: number
  readonly promise: Promise<T>
}

/** The part of the Worker interface the client needs; a fake can stand in for tests. */
export interface WorkerPort {
  postMessage(message: WorkerRequest): void
  addEventListener(type: 'message', listener: (event: MessageEvent<WorkerResponse>) => void): void
  terminate(): void
}

/** Rejection reason when a run is replaced by a newer one or cancelled. */
export class SupersededError extends Error {
  constructor() {
    super('The request was superseded or cancelled')
    this.name = 'SupersededError'
  }
}

interface Pending {
  resolve: (response: WorkerResponse) => void
  reject: (error: Error) => void
}

/** Promise-based access to the simulation worker. */
export class SimulationClient {
  private nextId = 1
  private readonly pending = new Map<number, Pending>()
  private currentRun: number | undefined
  private readonly port: WorkerPort

  constructor(port: WorkerPort) {
    this.port = port
    port.addEventListener('message', (event) => this.receive(event.data))
  }

  private receive(response: WorkerResponse): void {
    const entry = this.pending.get(response.id)
    if (!entry) return
    this.pending.delete(response.id)
    if (response.type === 'cancelled') entry.reject(new SupersededError())
    else if (response.type === 'error') entry.reject(new Error(response.message))
    else entry.resolve(response)
  }

  private request<T extends WorkerResponse['type']>(
    build: (id: number) => WorkerRequest,
    expected: T,
  ): { id: number; promise: Promise<Extract<WorkerResponse, { type: T }>> } {
    const id = this.nextId++
    const promise = new Promise<Extract<WorkerResponse, { type: T }>>((resolve, reject) => {
      this.pending.set(id, {
        resolve: (response) => {
          if (response.type === expected) resolve(response as Extract<WorkerResponse, { type: T }>)
          else reject(new Error(`Unexpected response ${response.type}`))
        },
        reject,
      })
    })
    this.port.postMessage(build(id))
    return { id, promise }
  }

  /**
   * Runs a circuit. Starting a new run supersedes the previous one: its promise rejects with
   * `SupersededError`, and the worker stops it at the next column boundary.
   */
  run(circuit: Circuit, seed?: number): Promise<RunSummary> {
    if (this.currentRun !== undefined) this.cancel(this.currentRun)
    const { id, promise } = this.request(
      (requestId) => ({
        type: 'run',
        id: requestId,
        circuit,
        ...(seed === undefined ? {} : { seed }),
      }),
      'run',
    )
    this.currentRun = id
    return promise.then((response) => response.result)
  }

  /** The full state vector after `column` (−1 = initial) of the run with `seed`. */
  async stateAt(circuit: Circuit, seed: number, column: number): Promise<StateVector> {
    const { promise } = this.request(
      (id) => ({ type: 'state', id, circuit, seed, column }),
      'state',
    )
    const { amplitudes } = await promise
    // The buffer was transferred to this thread, so wrap it without copying.
    return { numQubits: Math.log2(amplitudes.length / 2), amplitudes }
  }

  /** Pairwise mutual information after `column` for `qubits` (all by default). */
  async pairwise(
    circuit: Circuit,
    seed: number,
    column: number,
    qubits?: readonly number[],
  ): Promise<Float64Array> {
    const { promise } = this.request(
      (id) => ({
        type: 'pairwise',
        id,
        circuit,
        seed,
        column,
        ...(qubits === undefined ? {} : { qubits }),
      }),
      'pairwise',
    )
    return (await promise).matrix
  }

  /** Samples the real path through `column` (see `FramesRequest`). */
  frames(circuit: Circuit, seed: number, column: number, count: number): Job<TransitionFrames> {
    const { id, promise } = this.request(
      (requestId) => ({ type: 'frames', id: requestId, circuit, seed, column, count }),
      'frames',
    )
    return { id, promise: promise.then((response) => response.frames) }
  }

  /** Marginals and pairwise correlations of `qubits` after `column`. */
  subset(
    circuit: Circuit,
    seed: number,
    column: number,
    qubits: readonly number[],
  ): Job<SubsetSummary> {
    const { id, promise } = this.request(
      (requestId) => ({ type: 'subset', id: requestId, circuit, seed, column, qubits }),
      'subset',
    )
    return { id, promise: promise.then((response) => response.subset) }
  }

  /** Runs the circuit `shots` times and counts the outcomes. */
  shots(circuit: Circuit, seed: number, shots: number): Job<ShotsResult> {
    const { id, promise } = this.request(
      (requestId) => ({ type: 'shots', id: requestId, circuit, seed, shots }),
      'shots',
    )
    return { id, promise: promise.then((response) => response.shots) }
  }

  /** Rejects request `id` now and asks the worker to stop it. */
  cancel(id: number): void {
    const entry = this.pending.get(id)
    if (!entry) return
    this.pending.delete(id)
    entry.reject(new SupersededError())
    this.port.postMessage({ type: 'cancel', id })
  }

  dispose(): void {
    for (const id of this.pending.keys()) this.cancel(id)
    this.port.terminate()
  }
}

/**
 * Runs the engine on the main thread behind the same message interface, with structured
 * cloning like a real worker. Used in tests and where Worker is not available.
 */
export function createLocalPort(): WorkerPort {
  const listeners: ((event: MessageEvent<WorkerResponse>) => void)[] = []
  const port: WorkerPort = {
    addEventListener(_type, listener) {
      listeners.push(listener)
    },
    postMessage(message) {
      void engine.handle(structuredClone(message))
    },
    terminate() {
      engine.close()
    },
  }
  const engine = createEngine((response) => {
    const data = structuredClone(response)
    queueMicrotask(() => {
      for (const listener of listeners) listener(new MessageEvent('message', { data }))
    })
  })
  return port
}

/** A client backed by a real Web Worker when the platform has one. */
export function createSimulationClient(): SimulationClient {
  if (typeof Worker === 'undefined') return new SimulationClient(createLocalPort())
  const worker = new Worker(new URL('./simulation.worker.ts', import.meta.url), {
    type: 'module',
    name: 'simulation',
  })
  return new SimulationClient(worker as unknown as WorkerPort)
}
