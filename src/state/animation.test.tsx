import { act, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { zeroState } from '../core/state-vector'
import { summarize } from '../test/summarize'
import { createLocalPort, SimulationClient } from '../worker/client'
import { transitionFrames } from '../worker/engine'
import {
  type AnimationFrame,
  frameAt,
  frameCount,
  timeline,
  useAnimation,
  useStepAnimation,
} from './animation'
import { usePlayer } from './player'
import { SimulationProvider } from './use-simulation'
import { DEMOS } from './workspace'

function setReducedMotion(reduce: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (query: string) => ({
      matches: reduce && query.includes('reduce'),
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
  })
}

beforeEach(() => {
  setReducedMotion(false)
  useAnimation.setState({ frame: null })
  usePlayer.setState({ step: 0, followEnd: false, playing: false, speed: 1 })
})
afterEach(() => vi.restoreAllMocks())

describe('animation timeline', () => {
  it('splits a step into the unitary and three measurement stages', () => {
    expect(timeline(50, 100, 100)).toEqual({ phase: 'unitary', t: 0.5 })
    expect(timeline(120, 100, 100)).toEqual({ phase: 'measure', stage: 'probabilities' })
    expect(timeline(150, 100, 100)).toEqual({ phase: 'measure', stage: 'outcome' })
    expect(timeline(190, 100, 100)).toEqual({ phase: 'measure', stage: 'collapse' })
    expect(timeline(200, 100, 100)).toBeNull()
    expect(timeline(100, 100, 0)).toBeNull()
  })

  it('samples fewer frames for large registers', () => {
    expect(frameCount(3)).toBeGreaterThan(frameCount(14))
    expect(frameCount(14)).toBeGreaterThan(frameCount(20))
  })

  it('reads one frame of a transition', () => {
    const frames = transitionFrames(zeroState(1), [{ kind: 'gate', gate: 'X', target: 0 }], 0, 2)
    const middle = frameAt(frames, 1)
    // Half an X: the vector is on the equator, the probabilities are equal.
    expect(middle.bloch[2]).toBeCloseTo(0, 12)
    expect(Array.from(middle.outcomes.probabilities)).toEqual([
      expect.closeTo(0.5, 12),
      expect.closeTo(0.5, 12),
    ])
  })
})

function Harness({ client }: { client: SimulationClient }) {
  return (
    <SimulationProvider client={client}>
      <Animated />
    </SimulationProvider>
  )
}

const circuit = DEMOS.measuredBell
const result = summarize(circuit, 3)

function Animated() {
  useStepAnimation(circuit, 3, result)
  return null
}

describe('step animation', () => {
  it('plays frames of the real path when the player steps forward', async () => {
    const client = new SimulationClient(createLocalPort())
    const seen: AnimationFrame[] = []
    const unsubscribe = useAnimation.subscribe((s) => {
      if (s.frame) seen.push(s.frame)
    })
    render(<Harness client={client} />)
    act(() => usePlayer.getState().seek(1, result.columns.length))
    await waitFor(() => expect(seen.some((f) => f.phase === 'unitary')).toBe(true))
    expect(seen[0]?.step).toBe(1)
    await waitFor(() => expect(useAnimation.getState().frame).toBeNull(), { timeout: 3000 })
    unsubscribe()
    client.dispose()
  })

  it('stages a measurement: probabilities, outcome, collapse', async () => {
    const client = new SimulationClient(createLocalPort())
    const stages = new Set<string>()
    const unsubscribe = useAnimation.subscribe((s) => {
      if (s.frame?.stage) stages.add(s.frame.stage)
    })
    usePlayer.setState({ step: 2 })
    render(<Harness client={client} />)
    act(() => usePlayer.getState().seek(3, result.columns.length))
    await waitFor(() => expect(stages.has('collapse')).toBe(true), { timeout: 3000 })
    expect(stages).toEqual(new Set(['probabilities', 'outcome', 'collapse']))
    unsubscribe()
    client.dispose()
  })

  it('does nothing when the user prefers reduced motion, or when jumping', async () => {
    setReducedMotion(true)
    const client = new SimulationClient(createLocalPort())
    const spy = vi.spyOn(client, 'frames')
    render(<Harness client={client} />)
    act(() => usePlayer.getState().seek(1, result.columns.length))
    setReducedMotion(false)
    act(() => usePlayer.getState().seek(3, result.columns.length))
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(spy).not.toHaveBeenCalled()
    expect(useAnimation.getState().frame).toBeNull()
    client.dispose()
  })
})
