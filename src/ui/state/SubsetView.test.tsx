import { render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Circuit } from '../../core/circuit'
import { runCircuit } from '../../core/simulator'
import { marginalProbabilities, pairwiseMutualInformation } from '../../core/reduced'
import { usePlayer } from '../../state/player'
import { useSettings } from '../../state/settings'
import { linkedPairs, subsetLabel } from '../../state/use-subset'
import { useView } from '../../state/view'
import { summarize } from '../../test/summarize'
import type { SubsetSummary } from '../../worker/protocol'
import { EntanglementLinks } from '../editor/EntanglementLinks'
import { geometry } from '../editor/geometry'
import { StatePanel } from './StatePanel'

/** A Bell pair on q0, q1 and a lone |+⟩ on q2, plus a fourth idle qubit. */
const circuit: Circuit = {
  numQubits: 4,
  columns: [
    [
      { kind: 'gate', gate: 'H', target: 0 },
      { kind: 'gate', gate: 'H', target: 2 },
    ],
    [{ kind: 'gate', gate: 'X', target: 1, controls: [0] }],
  ],
}

function subsetOf(qubits: number[]): SubsetSummary {
  const { state } = runCircuit(circuit)
  return {
    column: 1,
    qubits,
    marginals: marginalProbabilities(state, qubits),
    pairwise: pairwiseMutualInformation(state, qubits),
  }
}

beforeEach(() => {
  localStorage.clear()
  useSettings.setState({ language: 'en', captions: true })
  usePlayer.setState({ step: 0, followEnd: true, playing: false, speed: 1 })
})

describe('honest partial views', () => {
  it('labels joint outcomes and finds linked pairs', () => {
    expect(subsetLabel(0b01, [3, 5])).toBe('01')
    expect(subsetLabel(0b10, [3, 5])).toBe('10')
    const pairs = linkedPairs(subsetOf([0, 1, 2]))
    expect(pairs).toEqual([{ a: 0, b: 1, bits: expect.closeTo(2, 10) }])
  })

  it('shows marginals, Bloch vectors and correlations instead of amplitudes', () => {
    useView.setState({ visibleQubits: { first: 1, last: 2 } })
    const result = summarize(circuit)
    render(
      <StatePanel
        circuit={circuit}
        status={{ status: 'done', result }}
        subset={{ subset: subsetOf([1, 2]), loading: false }}
      />,
    )
    expect(screen.getByText('Visible qubits: q1–q2 of 4')).toBeInTheDocument()
    expect(screen.queryByRole('table', { name: 'Amplitudes' })).not.toBeInTheDocument()
    const marginals = screen.getByRole('table', {
      name: 'Joint probabilities of the visible qubits (q2 q1)',
    })
    expect(within(marginals).getAllByRole('row')).toHaveLength(5)
    // q1 is entangled with q0, which is off screen.
    expect(screen.getByText('q1 is entangled with qubits outside the view.')).toBeInTheDocument()
    expect(screen.getAllByRole('radio', { name: /Bloch vector of q[12]/ })).toHaveLength(2)
  })

  it('shows amplitudes and correlations when every qubit is visible', () => {
    useView.setState({ visibleQubits: { first: 0, last: 3 } })
    const result = summarize(circuit)
    render(
      <StatePanel
        circuit={circuit}
        status={{ status: 'done', result }}
        subset={{ subset: subsetOf([0, 1, 2, 3]), loading: false }}
      />,
    )
    expect(screen.getByRole('table', { name: 'Amplitudes' })).toBeInTheDocument()
    expect(screen.getByText('q0 ↔ q1: 2 bits')).toBeInTheDocument()
  })

  it('draws an arc between correlated wires up close', () => {
    const { container } = render(
      <svg>
        <EntanglementLinks geometry={geometry(2)} step={2} subset={subsetOf([0, 1, 2])} />
      </svg>,
    )
    expect(container.querySelectorAll('path')).toHaveLength(1)
    const far = render(
      <svg>
        <EntanglementLinks geometry={geometry(1)} step={2} subset={subsetOf([0, 1, 2])} />
      </svg>,
    )
    expect(far.container.querySelector('path')).toBeNull()
  })
})
