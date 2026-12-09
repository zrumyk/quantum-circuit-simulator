import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { emptyCircuit } from '../../core/circuit'
import { useEditor } from '../../state/editor'
import { useSettings } from '../../state/settings'
import { DEMOS } from '../../state/workspace'
import { CircuitPanel } from './CircuitPanel'
import { EditorDnd } from './EditorDnd'

function renderPanel() {
  return render(
    <EditorDnd>
      <CircuitPanel />
    </EditorDnd>,
  )
}

const cell = (name: string | RegExp) => screen.getByRole('gridcell', { name })

beforeEach(() => {
  useSettings.setState({ theme: 'system', language: 'en' })
  useEditor.setState({ circuit: DEMOS.bell, past: [], future: [], cursor: { column: 0, qubit: 0 } })
})

describe('circuit panel', () => {
  it('edits the circuit from the keyboard', async () => {
    const user = userEvent.setup()
    renderPanel()
    cell('q0, step 1: H on q0').focus()

    await user.keyboard('{ArrowDown}')
    expect(cell('q1, step 1: empty')).toHaveFocus()
    await user.keyboard('z')
    expect(cell('q1, step 1: Z on q1')).toHaveFocus()
    expect(screen.getByText('Pauli Z placed at q1, step 1.')).toBeInTheDocument()

    await user.keyboard('{Alt>}{ArrowRight}{/Alt}')
    // Column 2 has no room (the CNOT spans q0–q1), so Z gets a new column after it.
    expect(cell('q1, step 3: Z on q1')).toHaveFocus()

    await user.keyboard('{Delete}')
    expect(cell('q1, step 3: empty')).toBeInTheDocument()
    expect(screen.getByText('Z on q1 removed.')).toBeInTheDocument()

    await user.keyboard('{ArrowLeft}{ArrowUp}{Delete}{Delete}')
    expect(screen.getByText('Not possible here.')).toBeInTheDocument()

    // The first Delete removed the CNOT's control; undo brings it back.
    expect(cell('q1, step 2: X on q1')).toBeInTheDocument()
    await user.keyboard('{Control>}z{/Control}')
    expect(cell('q1, step 2: X on q1, controlled by q0')).toBeInTheDocument()
  })

  it('removes a control instead of the whole gate', async () => {
    const user = userEvent.setup()
    renderPanel()
    cell('q0, step 2: X on q1, controlled by q0').focus()
    await user.click(cell('q0, step 2: X on q1, controlled by q0'))
    await user.click(screen.getByRole('button', { name: 'Remove control on q0' }))
    expect(cell('q1, step 2: X on q1')).toBeInTheDocument()
  })

  it('edits rotation angles with text, quick values and Enter from the grid', async () => {
    const user = userEvent.setup()
    useEditor.setState({
      circuit: { numQubits: 1, columns: [[{ kind: 'gate', gate: 'RY', target: 0, params: [1] }]] },
    })
    renderPanel()
    cell(/q0, step 1: Ry/).focus()
    await user.keyboard('{Enter}')
    const input = screen.getByRole('textbox', { name: 'θ' })
    expect(input).toHaveFocus()
    expect(input).toHaveValue('1')

    await user.clear(input)
    await user.type(input, 'nonsense')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('Not an angle. Try π/2, 0.5 or 90°.')).toBeInTheDocument()

    await user.clear(input)
    await user.type(input, '3pi/4{Enter}')
    expect(useEditor.getState().circuit.columns[0]?.[0]).toMatchObject({
      params: [(3 * Math.PI) / 4],
    })
    expect(screen.getByRole('textbox', { name: 'θ' })).toHaveValue('3π/4')

    await user.click(screen.getByRole('button', { name: 'π/2' }))
    expect(screen.getByRole('textbox', { name: 'θ' })).toHaveValue('π/2')
    await user.click(screen.getByRole('button', { name: 'Negate' }))
    expect(screen.getByRole('textbox', { name: 'θ' })).toHaveValue('−π/2')
  })

  it('adds and removes qubits, clears, and undoes', async () => {
    const user = userEvent.setup()
    renderPanel()
    const toolbar = screen.getByRole('toolbar', { name: 'Circuit tools' })
    const grid = screen.getByRole('grid', { name: 'Circuit editor' })
    await user.click(within(toolbar).getByRole('button', { name: 'Add qubit' }))
    expect(within(grid).getAllByRole('row')).toHaveLength(3)
    await user.click(within(toolbar).getByRole('button', { name: 'Remove q0' }))
    expect(within(grid).getAllByRole('row')).toHaveLength(2)
    expect(cell('q0, step 2: X on q0')).toBeInTheDocument()

    await user.click(within(toolbar).getByRole('button', { name: 'Clear circuit' }))
    expect(useEditor.getState().circuit).toEqual(emptyCircuit(2))
    expect(within(toolbar).getByRole('button', { name: 'Clear circuit' })).toBeDisabled()

    await user.click(within(toolbar).getByRole('button', { name: 'Undo' }))
    await user.click(within(toolbar).getByRole('button', { name: 'Undo' }))
    await user.click(within(toolbar).getByRole('button', { name: 'Undo' }))
    expect(useEditor.getState().circuit).toEqual(DEMOS.bell)
    expect(within(toolbar).getByRole('button', { name: 'Undo' })).toBeDisabled()
    await user.click(within(toolbar).getByRole('button', { name: 'Redo' }))
    expect(within(grid).getAllByRole('row')).toHaveLength(3)
  })
})
