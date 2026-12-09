import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { DICTIONARIES } from '../../i18n/messages'
import { useSettings } from '../../state/settings'
import { useEditor } from '../../state/editor'
import { DEMOS, useWorkspace } from '../../state/workspace'
import { describeOperation } from '../circuit/describe'
import { AppShell } from './AppShell'

beforeEach(() => {
  useSettings.setState({ theme: 'system', language: 'en' })
  useWorkspace.setState({ seed: 1 })
  useEditor.setState({ circuit: DEMOS.bell, past: [], future: [], cursor: { column: 0, qubit: 0 } })
})

function probabilityRows() {
  // State and probability columns of the amplitude table.
  const table = screen.getByRole('table', { name: 'Amplitudes' })
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => {
      const cells = row.querySelectorAll('th, td')
      return `${cells[0]?.textContent ?? ''}${cells[2]?.textContent ?? ''}`
    })
}

describe('AppShell', () => {
  it('simulates the circuit in the editor and loads examples', async () => {
    const user = userEvent.setup()
    render(<AppShell />)
    const grid = screen.getByRole('grid', { name: 'Circuit editor' })
    expect(within(grid).getAllByRole('row')).toHaveLength(2)
    await waitFor(() => expect(probabilityRows()).toEqual(['|00⟩50%', '|11⟩50%']))
    expect(screen.getByText(/2 qubits · simulated in/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /GHZ state/ }))
    expect(within(grid).getAllByRole('row')).toHaveLength(3)
    expect(
      screen.getByRole('gridcell', { name: 'q1, step 3: X on q2, controlled by q1' }),
    ).toBeInTheDocument()
    await waitFor(() => expect(probabilityRows()).toEqual(['|000⟩50%', '|111⟩50%']))
  })

  it('inserts the clicked palette gate at the selected cell', async () => {
    const user = userEvent.setup()
    render(<AppShell />)
    await user.click(screen.getByRole('gridcell', { name: 'q1, step 1: empty' }))
    await user.click(screen.getByRole('button', { name: 'Pauli X (NOT)' }))
    expect(screen.getByRole('gridcell', { name: 'q1, step 1: X on q1' })).toBeInTheDocument()
    await waitFor(() => expect(probabilityRows()).toEqual(['|01⟩50%', '|10⟩50%']))
  })

  it('shows agreeing measurement results and measures again with a new seed', async () => {
    const user = userEvent.setup()
    render(<AppShell />)
    await user.click(screen.getByRole('button', { name: /Measuring a Bell pair/ }))
    const measured = await screen.findByText(/^q0 = [01], q1 = [01]$/)
    const [, first, second] = /q0 = ([01]), q1 = ([01])/.exec(measured.textContent ?? '') ?? []
    expect(first).toBeDefined()
    expect(first).toBe(second)
    expect(probabilityRows()).toHaveLength(1)

    await user.click(screen.getByRole('button', { name: 'Measure again' }))
    expect(useWorkspace.getState().seed).not.toBe(1)
  })

  it('has a labelled toggle for the side panel and gate tooltips', async () => {
    const user = userEvent.setup()
    render(<AppShell />)
    const toggle = screen.getByRole('button', { name: 'Hide gates' })
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const hadamard = screen.getByRole('button', { name: 'Hadamard' })
    await user.hover(hadamard)
    expect(screen.getByRole('tooltip')).toHaveTextContent(/Turns \|0⟩ and \|1⟩.*Key: H/)
    expect(hadamard).toHaveAccessibleDescription(/equal superpositions/)
  })
})

describe('describeOperation', () => {
  it('reads operations in both languages', () => {
    const cnot = { kind: 'gate', gate: 'X', target: 1, controls: [0] } as const
    const swap = { kind: 'swap', targets: [0, 2], controls: [1] } as const
    expect(describeOperation(cnot, DICTIONARIES.en)).toBe('X on q1, controlled by q0')
    expect(describeOperation(cnot, DICTIONARIES.uk)).toBe('X на q1, керування: q0')
    expect(describeOperation(swap, DICTIONARIES.en)).toBe('Swap q0 and q2, controlled by q1')
    expect(describeOperation({ kind: 'measure', target: 0 }, DICTIONARIES.uk)).toBe(
      'Вимірювання q0',
    )
  })
})
