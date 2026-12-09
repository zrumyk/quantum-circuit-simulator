import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { useSettings } from '../../state/settings'
import { SimulationProvider } from '../../state/use-simulation'
import { DEMOS, useWorkspace } from '../../state/workspace'
import { createLocalPort, SimulationClient } from '../../worker/client'
import { topCounts } from './shot-bars'
import { ShotsPanel } from './ShotsPanel'

beforeEach(() => {
  localStorage.clear()
  useSettings.setState({ language: 'en' })
  useWorkspace.setState({ seed: 7 })
})

describe('shots panel', () => {
  it('keeps the most frequent outcomes', () => {
    const result = {
      shots: 10,
      seed: 1,
      qubits: [0],
      outcomes: Uint32Array.from([0, 1, 2]),
      counts: Uint32Array.from([5, 1, 4]),
      sampledAtEnd: true,
      durationMs: 1,
    }
    expect(topCounts(result, 2)).toEqual({
      bars: [
        { value: 0, count: 5 },
        { value: 2, count: 4 },
      ],
      hidden: 1,
    })
  })

  it('runs a measured Bell pair and counts only agreeing outcomes, reproducibly', async () => {
    const user = userEvent.setup()
    const client = new SimulationClient(createLocalPort())
    render(
      <SimulationProvider client={client}>
        <ShotsPanel circuit={DEMOS.measuredBell} />
      </SimulationProvider>,
    )
    expect(screen.getByLabelText('Seed')).toHaveValue(7)
    const count = screen.getByLabelText('Number of shots')
    await user.clear(count)
    await user.type(count, '500')
    await user.click(screen.getByRole('button', { name: 'Run' }))
    const summary = await screen.findByText(/500 shots with seed 7, sampled from the final state/)
    expect(summary).toBeInTheDocument()
    const table = screen.getByRole('table', { name: 'Outcomes (q1 q0)' })
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows.map((row) => row.querySelector('th')?.textContent)).toEqual(['00', '11'])
    const first = rows.map((row) => row.textContent)

    await user.click(screen.getByRole('button', { name: 'Run' }))
    await waitFor(() =>
      expect(
        within(screen.getByRole('table', { name: 'Outcomes (q1 q0)' }))
          .getAllByRole('row')
          .slice(1)
          .map((row) => row.textContent),
      ).toEqual(first),
    )
    client.dispose()
  })

  it('rejects an impossible shot count', async () => {
    const user = userEvent.setup()
    render(<ShotsPanel circuit={DEMOS.bell} />)
    const count = screen.getByLabelText('Number of shots')
    await user.clear(count)
    await user.type(count, '0')
    expect(screen.getByText(/Choose between 1 and/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Run' })).toBeDisabled()
  })
})
