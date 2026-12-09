import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { useEditor } from '../../state/editor'
import { usePlayer } from '../../state/player'
import { useSettings } from '../../state/settings'
import { useView } from '../../state/view'
import { DEMOS } from '../../state/workspace'
import { summarize } from '../../test/summarize'
import { EditorDnd } from './EditorDnd'
import { CircuitPanel } from './CircuitPanel'

beforeEach(() => {
  localStorage.clear()
  useSettings.setState({ language: 'en' })
  useView.setState({ zoom: 1, visibleQubits: null, visibleColumns: null })
  usePlayer.setState({ step: 0, followEnd: true, playing: false, speed: 1 })
  useEditor.setState({ circuit: DEMOS.bell, past: [], future: [], cursor: { column: 0, qubit: 0 } })
})

function setup() {
  const result = summarize(DEMOS.bell)
  render(
    <EditorDnd>
      <CircuitPanel status={{ status: 'done', result }} />
    </EditorDnd>,
  )
  return document.querySelector<HTMLElement>('[data-level]')
}

describe('semantic zoom', () => {
  it('draws P(1) bars at the middle level', () => {
    const canvas = setup()
    expect(canvas).toHaveAttribute('data-level', 'middle')
    expect(screen.getByRole('button', { name: /Zoom 100 %, gates view/ })).toBeInTheDocument()
    expect(document.querySelector('g[data-level="middle"]')?.children.length).toBe(4)
  })

  it('zooms with the buttons and keys, and changes the detail level', async () => {
    const user = userEvent.setup()
    const canvas = setup()
    await user.click(screen.getByRole('button', { name: 'Zoom in' }))
    await user.click(screen.getByRole('button', { name: 'Zoom in' }))
    expect(canvas).toHaveAttribute('data-level', 'close')
    // Inline Bloch spheres: one per qubit after each simulated column.
    expect(document.querySelector('g[data-level="close"]')?.children.length).toBe(4)

    await user.keyboard('----')
    expect(canvas).toHaveAttribute('data-level', 'far')
    expect(screen.getByTestId('heatmap')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Back to 100 %/ }))
    expect(useView.getState().zoom).toBe(1)
    await user.keyboard('=')
    expect(useView.getState().zoom).toBeCloseTo(1.25, 10)
  })

  it('fits the circuit with the button or the 0 key', async () => {
    const user = userEvent.setup()
    setup()
    useView.setState({ zoom: 2 })
    await user.keyboard('0')
    // jsdom has no layout, so the viewport measures 0 × 0 and the zoom goes to its minimum.
    expect(useView.getState().zoom).toBe(0.3)
  })
})

const touch = (x: number) => ({ clientX: x, clientY: 100, identifier: x }) as unknown as Touch

describe('touch pinch', () => {
  it('zooms with two fingers moving apart', () => {
    setup()
    const viewport = screen.getByTestId('circuit-viewport')
    const fire = (type: string, xs: number[]) => {
      const event = new Event(type, { bubbles: true, cancelable: true })
      Object.defineProperty(event, 'touches', { value: xs.map(touch) })
      viewport.dispatchEvent(event)
    }
    fire('touchstart', [100, 200])
    fire('touchmove', [50, 250])
    expect(useView.getState().zoom).toBeCloseTo(2, 10)
    fire('touchend', [])
    fire('touchmove', [0, 300])
    expect(useView.getState().zoom).toBeCloseTo(2, 10)
  })
})
