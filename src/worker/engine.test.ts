import { afterEach, describe, expect, it } from 'vitest'
import type { Circuit, Operation } from '../core/circuit'
import { gatePowerMatrix } from '../core/interpolate'
import { blochVectors, marginalProbabilities, mutualInformation } from '../core/reduced'
import { runCircuit } from '../core/simulator'
import { createEngine, type Engine, transitionFrames } from './engine'
import type { WorkerRequest, WorkerResponse } from './protocol'
import { zeroState } from '../core/state-vector'
import { applyMatrix } from '../core/apply'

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

  it('samples the real path through a column', async () => {
    const { send, responses } = setup()
    await send({ type: 'frames', id: 1, circuit: ghz, seed: 1, column: 0, count: 4 })
    const [response] = responses
    expect(response?.type).toBe('frames')
    if (response?.type !== 'frames') return
    const { frames } = response
    expect(frames.count).toBe(4)
    expect(Array.from(frames.indices)).toEqual([0, 1])
    // Frame k is H^(k/4) applied to |000⟩: compare with the core directly.
    for (let k = 0; k <= 4; k++) {
      const state = zeroState(3)
      applyMatrix(state, gatePowerMatrix('H', [], k / 4), 0)
      const expected = blochVectors(state)[0]
      expect(frames.bloch[3 * (k * 3)]).toBeCloseTo(expected?.x ?? NaN, 12)
      expect(frames.bloch[3 * (k * 3) + 2]).toBeCloseTo(expected?.z ?? NaN, 12)
      expect(frames.amplitudes[2 * (k * 2 + 1)]).toBeCloseTo(state.amplitudes[2], 12)
    }
    // The last frame is the state after H: |+⟩ on qubit 0.
    expect(frames.bloch[3 * 4 * 3]).toBeCloseTo(1, 12)
  })

  it('ends the frames of a measuring column before the collapse', () => {
    const before = zeroState(1)
    applyMatrix(before, gatePowerMatrix('H', [], 1), 0)
    const frames = transitionFrames(before, [{ kind: 'measure', target: 0 }], 0, 2)
    // Measurement is not unitary: every frame keeps the superposition.
    expect(frames.bloch[3 * 2]).toBeCloseTo(1, 12)
  })

  it('rejects frame requests outside the circuit or with a bad count', async () => {
    const { send, responses } = setup()
    await send({ type: 'frames', id: 1, circuit: ghz, seed: 1, column: 9, count: 4 })
    await send({ type: 'frames', id: 2, circuit: ghz, seed: 1, column: 0, count: 0 })
    expect(responses.map((r) => r.type)).toEqual(['error', 'error'])
  })

  it('summarises a subset: joint marginals and pairwise information', async () => {
    const { send, responses } = setup()
    await send({ type: 'subset', id: 1, circuit: ghz, seed: 1, column: 2, qubits: [0, 2] })
    const [response] = responses
    if (response?.type !== 'subset') throw new Error('expected a subset response')
    const state = runCircuit({ ...ghz, columns: ghz.columns.slice(0, 3) }, { seed: 1 }).state
    expect(Array.from(response.subset.marginals)).toEqual(
      Array.from(marginalProbabilities(state, [0, 2])),
    )
    expect(response.subset.pairwise[1]).toBeCloseTo(1, 10)
  })

  it('skips the joint marginals of a large subset', async () => {
    const { send, responses } = setup()
    const qubits = Array.from({ length: 7 }, (_, q) => q)
    await send({
      type: 'subset',
      id: 1,
      circuit: { numQubits: 7, columns: [] },
      seed: 1,
      column: -1,
      qubits,
    })
    const [response] = responses
    if (response?.type !== 'subset') throw new Error('expected a subset response')
    expect(response.subset.marginals).toHaveLength(0)
    expect(response.subset.pairwise).toHaveLength(49)
  })

  it('counts shots by sampling the final state when measurements can be deferred', async () => {
    const { send, responses } = setup()
    await send({ type: 'shots', id: 1, circuit: ghz, seed: 5, shots: 2000 })
    const [response] = responses
    if (response?.type !== 'shots') throw new Error('expected a shots response')
    const { shots } = response
    expect(shots.sampledAtEnd).toBe(true)
    expect(shots.qubits).toEqual([0, 1])
    expect(Array.from(shots.outcomes)).toEqual([0, 3])
    const total = Array.from(shots.counts).reduce((a, b) => a + b, 0)
    expect(total).toBe(2000)
    expect(shots.counts[0] ?? 0).toBeGreaterThan(850)
    expect(shots.counts[0] ?? 0).toBeLessThan(1150)
  })

  it('simulates every shot when a measured qubit is used again', async () => {
    const circuit: Circuit = {
      numQubits: 2,
      columns: [
        [{ kind: 'gate', gate: 'H', target: 0 }],
        [{ kind: 'measure', target: 0 }],
        [{ kind: 'gate', gate: 'X', target: 1, controls: [0] }],
        [{ kind: 'measure', target: 1 }],
      ],
    }
    const { send, responses } = setup()
    await send({ type: 'shots', id: 1, circuit, seed: 9, shots: 400 })
    await send({ type: 'shots', id: 2, circuit, seed: 9, shots: 400 })
    const [first, second] = responses
    if (first?.type !== 'shots' || second?.type !== 'shots') throw new Error('expected shots')
    expect(first.shots.sampledAtEnd).toBe(false)
    // The two qubits always agree: outcomes 00 and 11 only.
    expect(Array.from(first.shots.outcomes)).toEqual([0, 3])
    // The same seed gives the same counts.
    expect(Array.from(second.shots.counts)).toEqual(Array.from(first.shots.counts))
  })

  it('reads out every qubit of a circuit without measurements', async () => {
    const { send, responses } = setup()
    await send({
      type: 'shots',
      id: 1,
      circuit: { numQubits: 2, columns: [[{ kind: 'gate', gate: 'X', target: 1 }]] },
      seed: 1,
      shots: 10,
    })
    const [response] = responses
    if (response?.type !== 'shots') throw new Error('expected a shots response')
    expect(Array.from(response.shots.outcomes)).toEqual([2])
    expect(Array.from(response.shots.counts)).toEqual([10])
  })

  it('rejects a bad shot count', async () => {
    const { send, responses } = setup()
    await send({ type: 'shots', id: 1, circuit: ghz, seed: 1, shots: 0 })
    expect(responses[0]?.type).toBe('error')
  })
})
