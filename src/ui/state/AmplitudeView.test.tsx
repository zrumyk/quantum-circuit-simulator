import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { amplitudeData } from '../../state/amplitudes'
import { useSettings } from '../../state/settings'
import { DEMOS } from '../../state/workspace'
import { summarize } from '../../test/summarize'
import { ketTerms } from '../math/ket'
import { MathPanel } from '../math/MathPanel'
import { AmplitudeView } from './AmplitudeView'

beforeEach(() => {
  localStorage.clear()
  useSettings.setState({ language: 'en', amplitudeView: 'circles' })
})

const interference = summarize({
  numQubits: 1,
  columns: [[{ kind: 'gate', gate: 'X', target: 0 }], [{ kind: 'gate', gate: 'H', target: 0 }]],
})

describe('amplitude view', () => {
  it('lists amplitudes with phases and switches between circles and bars', async () => {
    const user = userEvent.setup()
    const last = interference.columns[2]
    if (!last) throw new Error('missing column')
    render(<AmplitudeView data={amplitudeData(last.outcomes, 1)} />)
    const rows = within(screen.getByRole('table', { name: 'Amplitudes' })).getAllByRole('row')
    // X then H: (|0⟩ − |1⟩)/√2, so |1⟩ has phase π.
    expect(rows[1]?.textContent).toBe('|0⟩0.70750%0')
    expect(rows[2]?.textContent).toBe('|1⟩−0.70750%π')
    expect(screen.getByText(/Filled area: probability/)).toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: 'Bars' }))
    expect(useSettings.getState().amplitudeView).toBe('bars')
    expect(screen.getByText(/Height: probability/)).toBeInTheDocument()
  })

  it('collapses a large register to its largest amplitudes', () => {
    const outcomes = {
      indices: Uint32Array.from({ length: 20 }, (_, k) => k),
      amplitudes: new Float64Array(40).fill(Math.sqrt(1 / 20)),
      truncated: false,
    }
    render(<AmplitudeView data={amplitudeData(outcomes, 8)} />)
    expect(screen.getByText('4 more states with smaller amplitudes')).toBeInTheDocument()
  })
})

describe('math panel', () => {
  it('writes the state as a ket', () => {
    const bell = summarize(DEMOS.bell).columns[2]
    if (!bell) throw new Error('missing column')
    expect(ketTerms(amplitudeData(bell.outcomes, 2)).text).toBe('0.707|00⟩ + 0.707|11⟩')
    const minus = interference.columns[2]
    if (!minus) throw new Error('missing column')
    expect(ketTerms(amplitudeData(minus.outcomes, 1)).text).toBe('0.707|0⟩ − 0.707|1⟩')
  })

  it('shows the matrices of the step and the numbers per qubit', async () => {
    const user = userEvent.setup()
    const bell = summarize(DEMOS.bell).columns[2]
    if (!bell) throw new Error('missing column')
    render(
      <MathPanel
        operations={DEMOS.bell.columns[1] ?? []}
        step={2}
        amplitudes={amplitudeData(bell.outcomes, 2)}
        bloch={bell.bloch}
        qubitP1={bell.qubitP1}
      />,
    )
    await user.click(screen.getByText('Math'))
    const matrix = screen.getByRole('table', { name: 'Matrix of X' })
    expect(
      within(matrix)
        .getAllByRole('cell')
        .map((c) => c.textContent),
    ).toEqual(['0', '1', '1', '0'])
    expect(screen.getByText('Acts only on the part of the state where q0 = 1.')).toBeInTheDocument()
    expect(screen.getByText('|ψ⟩ = 0.707|00⟩ + 0.707|11⟩')).toBeInTheDocument()
  })
})
