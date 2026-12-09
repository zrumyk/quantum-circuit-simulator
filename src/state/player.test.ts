import { beforeEach, describe, expect, it } from 'vitest'
import { currentStep, usePlayer } from './player'

const state = () => usePlayer.getState()
const shown = (total: number) => currentStep(state(), total)

beforeEach(() => usePlayer.setState({ step: 0, followEnd: true, playing: false, speed: 1 }))

describe('player', () => {
  it('follows the end by default, also when the circuit grows', () => {
    expect(shown(3)).toBe(2)
    expect(shown(5)).toBe(4)
  })

  it('seeks within bounds and stays put as the circuit grows', () => {
    state().seek(1, 4)
    expect(shown(4)).toBe(1)
    expect(shown(8)).toBe(1)
    state().seek(-3, 4)
    expect(shown(4)).toBe(0)
    state().seek(9, 4)
    expect(state().followEnd).toBe(true)
  })

  it('clamps a remembered step when the circuit shrinks', () => {
    state().seek(3, 6)
    expect(shown(2)).toBe(1)
  })

  it('steps forward and back, pausing playback', () => {
    state().play(4)
    state().stepBy(-1, 4)
    expect(state().playing).toBe(false)
    expect(shown(4)).toBe(0)
    state().stepBy(1, 4)
    state().stepBy(1, 4)
    expect(shown(4)).toBe(2)
  })

  it('plays from the start when at the end and stops at the last step', () => {
    state().play(3)
    expect(state().playing).toBe(true)
    expect(shown(3)).toBe(0)
    state().advance(3)
    expect(shown(3)).toBe(1)
    expect(state().playing).toBe(true)
    state().advance(3)
    expect(shown(3)).toBe(2)
    expect(state().playing).toBe(false)
    expect(state().followEnd).toBe(true)
  })

  it('does not play a circuit without steps', () => {
    state().play(1)
    expect(state().playing).toBe(false)
  })

  it('changes speed', () => {
    state().setSpeed(2)
    expect(state().speed).toBe(2)
  })
})
