import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import type { Circuit } from '../core/circuit'
import { createLocalPort, SimulationClient } from '../worker/client'
import { SimulationProvider, useSimulation } from './use-simulation'

const bell: Circuit = {
  numQubits: 2,
  columns: [
    [{ kind: 'gate', gate: 'H', target: 0 }],
    [{ kind: 'gate', gate: 'X', target: 1, controls: [0] }],
  ],
}
const flip: Circuit = { numQubits: 1, columns: [[{ kind: 'gate', gate: 'X', target: 0 }]] }

let client: SimulationClient
afterEach(() => client.dispose())

function wrapper({ children }: { children: ReactNode }) {
  return <SimulationProvider client={client}>{children}</SimulationProvider>
}

describe('useSimulation', () => {
  it('is idle without a circuit and runs one when given', async () => {
    client = new SimulationClient(createLocalPort())
    const { result, rerender } = renderHook(
      ({ circuit }: { circuit: Circuit | null }) => useSimulation(circuit, 1),
      { wrapper, initialProps: { circuit: null as Circuit | null } },
    )
    expect(result.current.status).toBe('idle')

    rerender({ circuit: bell })
    await waitFor(() => expect(result.current.status).toBe('done'))
    expect(result.current.status === 'done' && result.current.result.numQubits).toBe(2)

    rerender({ circuit: flip })
    expect(result.current).toMatchObject({ status: 'running', previous: { numQubits: 2 } })
    await waitFor(() => {
      expect(result.current.status === 'done' && result.current.result.numQubits).toBe(1)
    })
  })

  it('reports errors', async () => {
    client = new SimulationClient(createLocalPort())
    const bad: Circuit = { numQubits: 1, columns: [[{ kind: 'gate', gate: 'X', target: 4 }]] }
    const { result } = renderHook(() => useSimulation(bad), { wrapper })
    await waitFor(() => expect(result.current.status).toBe('error'))
  })
})
