import { afterEach, describe, expect, it } from 'vitest'
import type { Circuit, Operation } from '../core/circuit'
import { mutualInformation } from '../core/reduced'
import { runCircuit } from '../core/simulator'
import { createEngine, type Engine } from './engine'
import type { WorkerRequest, WorkerResponse } from './protocol'

const ghz: Circuit = {
  numQubits: 3,
  columns: [
    [{ kind: 'gate', gate: 'H', target: 0 }],
    [{ kind: 'gate', gate: 'X', target: 1, controls: [0] }],
    [{ kind: 'gate', gate: 'X', target: 2, controls: [1] }],
    [
      { kind: 'measure', target: 0 },
      { kind: 'measure', target: 1 },
    ],
  ],
}

/** Many columns of Hadamards, so a run lasts long enough to be interrupted. */
function longCircuit(numQubits: number, numColumns: number): Circuit {
  const column: Operation[] = Array.from({ length: numQubits }, (_, q) => ({
    kind: 'gate',
    gate: 'H',
    target: q,
  }))
  return { numQubits, columns: Array.from({ length: numColumns }, () => column) }
}

let engines: Engine[] = []
afterEach(() => {
  for (const engine of engines) engine.close()
  engines = []
})

/** An engine whose clock advances on every reading, so it yields after every column. */
function setup(options: { alwaysYield?: boolean } = {}) {
  const responses: WorkerResponse[] = []
  let clock = 0
  const now = options.alwaysYield ? () => (clock += 100) : () => performance.now()
  const engine = createEngine((response) => responses.push(response), now)
  engines.push(engine)
  return { engine, responses, send: (request: WorkerRequest) => engine.handle(request) }
}

describe('simulation engine', () => {
  it('runs a circuit and summarises every column', async () => {
    const { send, responses } = setup()
    await send({ type: 'run', id: 1, circuit: ghz, seed: 7 })
    const [response] = responses
    expect(response?.type).toBe('run')
    if (response?.type !== 'run') return
    const { result } = response
    expect(result.seed).toBe(7)
    expect(result.numQubits).toBe(3)
    expect(result.columns.map((c) => c.column)).toEqual([-1, 0, 1, 2, 3])
    expect(Array.from(result.columns[3]?.outcomes.indices ?? [])).toEqual([0, 7])
    const measured = result.columns[4]?.measurements ?? []
    expect(measured.map((m) => m.qubit)).toEqual([0, 1])
    expect(measured[0]?.outcome).toBe(measured[1]?.outcome)
    // The same seed in the core simulator gives the same outcomes.
    const reference = runCircuit(ghz, { seed: 7 })
    expect(measured.map((m) => m.outcome)).toEqual(reference.measurements.map((m) => m.outcome))
  })

  it('returns the state of any column, reproducing measurements from the seed', async () => {
    const { send, responses } = setup()
    for (const column of [-1, 1, 3]) {
      await send({ type: 'state', id: 10 + column, circuit: ghz, seed: 3, column })
    }
    const reference = runCircuit(ghz, { seed: 3, snapshots: true })
    responses.forEach((response, k) => {
      expect(response.type).toBe('state')
      if (response.type !== 'state') return
      const snapshot = reference.snapshots[[0, 2, 4][k] ?? 0]
      expect(Array.from(response.amplitudes)).toEqual(Array.from(snapshot?.amplitudes ?? []))
    })
  })

  it('computes pairwise mutual information on request', async () => {
    const { send, responses } = setup()
    await send({ type: 'pairwise', id: 1, circuit: ghz, seed: 1, column: 2, qubits: [0, 2] })
    const [response] = responses
    expect(response?.type).toBe('pairwise')
    if (response?.type !== 'pairwise') return
    const state = runCircuit({ ...ghz, columns: ghz.columns.slice(0, 3) }, { seed: 1 }).state
    expect(response.matrix[1]).toBeCloseTo(mutualInformation(state, 0, 2), 10)
  })

  it('reports invalid input as an error', async () => {
    const { send, responses } = setup()
    await send({
      type: 'run',
      id: 1,
      circuit: { numQubits: 1, columns: [[{ kind: 'gate', gate: 'X', target: 3 }]] },
    })
    await send({ type: 'state', id: 2, circuit: ghz, seed: 1, column: 9 })
    expect(responses.map((r) => r.type)).toEqual(['error', 'error'])
    expect(responses[0]?.type === 'error' && responses[0].message).toMatch(/outside/)
  })

  it('stops a run when a newer run starts', async () => {
    const { send, responses } = setup({ alwaysYield: true })
    const first = send({ type: 'run', id: 1, circuit: longCircuit(10, 200), seed: 1 })
    const second = send({ type: 'run', id: 2, circuit: ghz, seed: 1 })
    await Promise.all([first, second])
    expect(responses.map((r) => [r.type, r.id])).toEqual([
      ['cancelled', 1],
      ['run', 2],
    ])
  })

  it('stops a request when it is cancelled', async () => {
    const { send, responses } = setup({ alwaysYield: true })
    const job = send({ type: 'state', id: 5, circuit: longCircuit(10, 200), seed: 1, column: 199 })
    await send({ type: 'cancel', id: 5 })
    await job
    expect(responses).toEqual([{ type: 'cancelled', id: 5 }])
  })
})
