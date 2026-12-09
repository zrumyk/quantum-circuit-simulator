import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { DICTIONARIES } from '../../i18n/messages'
import { useSettings } from '../../state/settings'
import { useWorkspace } from '../../state/workspace'
import { describeOperation } from '../circuit/describe'
import { AppShell } from './AppShell'

beforeEach(() => {
  useSettings.setState({ theme: 'system', language: 'en' })
  useWorkspace.setState({ demo: 'bell', seed: 1 })
})

function probabilityRows() {
  const table = screen.getByRole('table', { name: 'Probabilities' })
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => row.textContent)
}

describe('AppShell', () => {
  it('simulates the selected example and shows its probabilities', async () => {
    const user = userEvent.setup()
    render(<AppShell />)
    expect(screen.getByRole('img', { name: 'Circuit with 2 qubits and 2 steps' })).toBeVisible()
    await waitFor(() => expect(probabilityRows()).toEqual(['|00⟩50%', '|11⟩50%']))
    expect(screen.getByRole('status')).toHaveTextContent(/2 qubits · simulated in/)

    await user.click(screen.getByRole('radio', { name: /GHZ state/ }))
    expect(screen.getByRole('img', { name: 'Circuit with 3 qubits and 3 steps' })).toBeVisible()
    await waitFor(() => expect(probabilityRows()).toEqual(['|000⟩50%', '|111⟩50%']))
    expect(screen.getByText('Step 3: X on q2, controlled by q1')).toBeInTheDocument()
  })

  it('shows agreeing measurement results and measures again with a new seed', async () => {
    const user = userEvent.setup()
    useWorkspace.setState({ demo: 'measuredBell', seed: 1 })
    render(<AppShell />)
    const measured = await screen.findByText(/^q0 = [01], q1 = [01]$/)
    const [, first, second] = /q0 = ([01]), q1 = ([01])/.exec(measured.textContent ?? '') ?? []
    expect(first).toBeDefined()
    expect(first).toBe(second)
    expect(probabilityRows()).toHaveLength(1)

    await user.click(screen.getByRole('button', { name: 'Measure again' }))
    expect(useWorkspace.getState().seed).not.toBe(1)
  })

  it('has a labelled toggle for the examples panel', () => {
    render(<AppShell />)
    const toggle = screen.getByRole('button', { name: 'Hide examples' })
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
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
