import { create } from 'zustand'

export const SPEEDS = [0.5, 1, 2] as const
export type Speed = (typeof SPEEDS)[number]

/** Time per step at 1× speed. */
export const STEP_MS = 1000

/**
 * Playback through the steps of a run. Step 0 is the initial state and step k the state after
 * column k−1, so a circuit with c columns has c + 1 steps. Every action takes `total`, the
 * current number of steps, because the circuit can change at any moment.
 */
interface PlayerStore {
  /** The step shown, when not following the end. */
  readonly step: number
  /** Show the last step and stay there as the circuit grows (the default while editing). */
  readonly followEnd: boolean
  readonly playing: boolean
  readonly speed: Speed
  seek(step: number, total: number): void
  stepBy(delta: number, total: number): void
  /** Starts playing; from the end it starts over from the initial state. */
  play(total: number): void
  pause(): void
  /** One tick of playback; stops at the last step. */
  advance(total: number): void
  setSpeed(speed: Speed): void
}

/** The step to show for a run with `total` steps. */
export function currentStep(state: Pick<PlayerStore, 'step' | 'followEnd'>, total: number): number {
  const last = Math.max(0, total - 1)
  return state.followEnd ? last : Math.min(Math.max(0, state.step), last)
}

export const usePlayer = create<PlayerStore>()((set, get) => {
  const seek = (step: number, total: number) => {
    const last = Math.max(0, total - 1)
    const clamped = Math.min(Math.max(0, step), last)
    set({ step: clamped, followEnd: clamped === last })
  }

  return {
    step: 0,
    followEnd: true,
    playing: false,
    speed: 1,
    seek,
    stepBy(delta, total) {
      set({ playing: false })
      seek(currentStep(get(), total) + delta, total)
    },
    play(total) {
      const step = currentStep(get(), total)
      if (step >= total - 1) set({ step: 0, followEnd: total <= 1 })
      set({ playing: total > 1 })
    },
    pause() {
      set({ playing: false })
    },
    advance(total) {
      const next = currentStep(get(), total) + 1
      seek(next, total)
      if (next >= total - 1) set({ playing: false })
    },
    setSpeed(speed) {
      set({ speed })
    },
  }
})
