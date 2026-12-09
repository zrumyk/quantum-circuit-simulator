import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { useSettings } from '../../state/settings'
import { DEMOS } from '../../state/workspace'
import { summarize } from '../../test/summarize'
import { BlochPanel } from './BlochPanel'

beforeEach(() => {
  useSettings.setState({ language: 'en' })
})

describe('Bloch panel', () => {
  it('describes every qubit and shows the chosen one large (2D without WebGL)', async () => {
    const user = userEvent.setup()
    // After H on q0 of a Bell circuit: q0 is |+⟩, q1 is |0⟩.
    const summary = summarize(DEMOS.bell).columns[1]
    if (!summary) throw new Error('missing column')
    render(<BlochPanel bloch={summary.bloch} qubits={[0, 1]} />)
    const q0 = screen.getByRole('radio', { name: 'Bloch vector of q0: x 1, y 0, z 0, length 1' })
    expect(q0).toBeChecked()
    expect(screen.queryByText(/shorter arrow/i)).not.toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: /Bloch vector of q1/ }))
    expect(screen.getByText('Bloch vector of q1: x 0, y 0, z 1, length 1')).toBeInTheDocument()
  })

  it('explains short vectors of entangled qubits', () => {
    const summary = summarize(DEMOS.bell).columns[2]
    if (!summary) throw new Error('missing column')
    render(<BlochPanel bloch={summary.bloch} qubits={[0, 1]} />)
    expect(
      screen.getByRole('radio', { name: 'Bloch vector of q0: x 0, y 0, z 0, length 0' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/shorter arrow/i)).toBeInTheDocument()
  })
})
