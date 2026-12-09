import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Circuit } from '../../core/circuit'
import { DICTIONARIES } from '../../i18n/messages'
import { captionFor } from '../../state/captions'
import { usePlayer } from '../../state/player'
import { useSettings } from '../../state/settings'
import { DEMOS } from '../../state/workspace'
import { summarize } from '../../test/summarize'
import { captionText } from './caption-text'
import { histogramBars } from './histogram-bars'
import { StatePanel } from './StatePanel'

const ghz = DEMOS.ghz
const done = (circuit: Circuit) => ({ status: 'done', result: summarize(circuit) }) as const

beforeEach(() => {
  localStorage.clear()
  useSettings.setState({ theme: 'system', language: 'en', captions: true })
  usePlayer.setState({ step: 0, followEnd: true, playing: false, speed: 1 })
})
afterEach(() => vi.useRealTimers())

describe('state panel with the player', () => {
  it('shows the last step by default and steps back with captions', async () => {
    const user = userEvent.setup()
    render(<StatePanel circuit={ghz} status={done(ghz)} />)
    expect(screen.getByText('Step 3 of 3')).toBeInTheDocument()
    expect(
      screen.getByText('CNOT q1→q2: q2 is now entangled with other qubits.'),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Step back' }))
    await user.click(screen.getByRole('button', { name: 'Step back' }))
    expect(screen.getByText('After step 1')).toBeInTheDocument()
    expect(screen.getByText('H q0: q0 is now in a superposition of 0 and 1.')).toBeInTheDocument()

    await user.keyboard('j')
    expect(screen.getByText('Start: every qubit is |0⟩.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Step back' })).toBeDisabled()
    expect(screen.getByRole('slider', { name: 'Step' })).toHaveValue('0')

    await user.click(screen.getByRole('checkbox', { name: 'Captions' }))
    expect(screen.queryByText('Start: every qubit is |0⟩.')).not.toBeInTheDocument()
  })

  it('plays through the steps at the chosen speed', () => {
    vi.useFakeTimers()
    render(<StatePanel circuit={ghz} status={done(ghz)} />)
    act(() => screen.getByRole('button', { name: 'Play' }).click())
    expect(screen.getByText('Start (of 3 steps)')).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(1000))
    expect(screen.getByText('Step 1 of 3')).toBeInTheDocument()
    act(() => usePlayer.getState().setSpeed(2))
    act(() => vi.advanceTimersByTime(1000))
    expect(screen.getByText('Step 3 of 3')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument()
  })

  it('seeks with the scrubber', () => {
    render(<StatePanel circuit={ghz} status={done(ghz)} />)
    const slider = screen.getByRole('slider', { name: 'Step' })
    expect(slider).toHaveAttribute('aria-valuetext', 'Step 3 of 3')
    act(() => usePlayer.getState().seek(2, 4))
    expect(screen.getByText('After step 2')).toBeInTheDocument()
  })
})

describe('captions and bars', () => {
  it('words captions in Ukrainian too', () => {
    const circuit = DEMOS.measuredBell
    const result = summarize(circuit, 3)
    const text = captionText(captionFor(circuit, result, 3), DICTIONARIES.uk, 'uk')
    expect(text).toMatch(
      /^Вимірювання q0, Вимірювання q1: виміряно q0 = ([01]) \(50%\), q1 = \1 \(100%\)\.$/,
    )
  })

  it('draws every basis state for small registers and the likeliest for large ones', () => {
    const bell = summarize(DEMOS.bell)
    const last = bell.columns.at(-1)
    expect(last && histogramBars(last, 2)).toEqual({
      bars: [
        { label: '00', probability: expect.closeTo(0.5) },
        { label: '01', probability: 0 },
        { label: '10', probability: 0 },
        { label: '11', probability: expect.closeTo(0.5) },
      ],
      total: 4,
    })
    const wide: Circuit = {
      numQubits: 6,
      columns: [Array.from({ length: 6 }, (_, q) => ({ kind: 'gate', gate: 'H', target: q }))],
    }
    const uniform = summarize(wide).columns.at(-1)
    const bars = uniform && histogramBars(uniform, 6)
    expect(bars?.bars).toHaveLength(32)
    expect(bars?.total).toBe(64)
  })
})
