import { afterEach, describe, expect, it } from 'vitest'
import type { Circuit, Operation } from '../core/circuit'
import { runCircuit } from '../core/simulator'
import { createLocalPort, SimulationClient, SupersededError } from './client'

const bell: Circuit = {
  numQubits: 2,
  columns: [
    [{ kind: 'gate', gate: 'H', target: 0 }],
    [{ kind: 'gate', gate: 'X', target: 1, controls: [0] }],
  ],
}

function longCircuit(numQubits: number, numColumns: number): Circuit {
  const column: Operation[] = Array.from({ length: numQubits }, (_, q) => ({
    kind: 'gate',
    gate: 'H',
    target: q,
  }))
  return { numQubits, columns: Array.from({ length: numColumns }, () => column) }
}

let clients: SimulationClient[] = []
afterEach(() => {
  for (const client of clients) client.dispose()
  clients = []
})

function setup() {
  const client = new SimulationClient(createLocalPort())
  clients.push(client)
  return client
}

describe('SimulationClient', () => {
  it('runs a circuit through the message protocol', async () => {
    const result = await setup().run(bell, 4)
    expect(result.seed).toBe(4)
    expect(result.columns).toHaveLength(3)
    expect(Array.from(result.columns[2]?.outcomes.indices ?? [])).toEqual([0, 3])
  })

  it('supersedes an older run with a newer one', async () => {
    const client = setup()
    const first = client.run(longCircuit(14, 400), 1)
    const second = client.run(bell, 1)
    await expect(first).rejects.toBeInstanceOf(SupersededError)
    await expect(second).resolves.toMatchObject({ numQubits: 2 })
  })

  it('fetches the state vector and pairwise correlations of a column', async () => {
    const client = setup()
    const state = await client.stateAt(bell, 1, 1)
    expect(state.numQubits).toBe(2)
    const reference = runCircuit(bell, { seed: 1 }).state
    expect(Array.from(state.amplitudes)).toEqual(Array.from(reference.amplitudes))
    const matrix = await client.pairwise(bell, 1, 1)
    expect(matrix[1]).toBeCloseTo(2, 10)
  })

  it('fetches transition frames, subset summaries and shot counts', async () => {
    const client = setup()
    const frames = await client.frames(bell, 1, 0, 2).promise
    expect(frames.count).toBe(2)
    const subset = await client.subset(bell, 1, 1, [0, 1]).promise
    expect(Array.from(subset.marginals)).toEqual([
      expect.closeTo(0.5, 12),
      0,
      0,
      expect.closeTo(0.5, 12),
    ])
    const shots = await client.shots(bell, 1, 100).promise
    expect(Array.from(shots.counts).reduce((a, b) => a + b, 0)).toBe(100)
  })

  it('rejects with the worker error message', async () => {
    const bad: Circuit = { numQubits: 1, columns: [[{ kind: 'gate', gate: 'RX', target: 0 }]] }
    await expect(setup().run(bad)).rejects.toThrow(/parameter/)
  })

  it('rejects pending requests on dispose', async () => {
    const client = new SimulationClient(createLocalPort())
    const pending = client.run(longCircuit(14, 400))
    client.dispose()
    await expect(pending).rejects.toBeInstanceOf(SupersededError)
  })
})
