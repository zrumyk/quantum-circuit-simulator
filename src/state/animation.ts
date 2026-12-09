import { useEffect, useRef } from 'react'
import { create } from 'zustand'
import type { Circuit } from '../core/circuit'
import type { MeasurementRecord } from '../core/simulator'
import { SupersededError } from '../worker/client'
import type { RunSummary, TransitionFrames } from '../worker/protocol'
import { currentStep, STEP_MS, usePlayer } from './player'
import { useSimulationClient } from './use-simulation'

/**
 * Animated transitions between player steps. Moving one step forward plays the column's unitary
 * along the real path Uᵗ (frames sampled by the worker, so every frame is a genuine quantum
 * state), then, if the column measures, three stages: the probabilities, the sampled outcome and
 * the collapse. Nothing animates when the user prefers reduced motion.
 */

export type MeasureStage = 'probabilities' | 'outcome' | 'collapse'

export interface AnimationFrame {
  /** The step being animated towards. */
  readonly step: number
  readonly phase: 'unitary' | 'measure'
  /** Progress of the unitary, 0…1. */
  readonly t: number
  /** Bloch vectors of the frame (3n), or null to show the step's own summary. */
  readonly bloch: Float64Array | null
  /** Tracked amplitudes of the frame, or null to show the step's own summary. */
  readonly outcomes: {
    readonly indices: Uint32Array
    readonly amplitudes: Float64Array
    readonly probabilities: Float64Array
  } | null
  readonly stage: MeasureStage | null
  readonly measurements: readonly MeasurementRecord[]
}

interface AnimationStore {
  readonly frame: AnimationFrame | null
  show(frame: AnimationFrame | null): void
}

export const useAnimation = create<AnimationStore>()((set) => ({
  frame: null,
  show: (frame) => set({ frame }),
}))

/** Longest animation of one step, so slow speeds do not drag. */
const MAX_DURATION_MS = 1400
/** Share of the step time an animation may use; the rest shows the result at rest. */
const STEP_SHARE = 0.8
/** Measurement stages, as shares of the measurement part. */
const STAGES: readonly [MeasureStage, number][] = [
  ['probabilities', 0.4],
  ['outcome', 0.35],
  ['collapse', 0.25],
]

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/** Frames to sample: finer for small registers, where they are cheap. */
export function frameCount(numQubits: number): number {
  if (numQubits <= 10) return 36
  if (numQubits <= 15) return 20
  return 10
}

/** Frame k of a transition, as the views use it. */
export function frameAt(frames: TransitionFrames, k: number) {
  const n = frames.numQubits
  const m = frames.indices.length
  const amplitudes = frames.amplitudes.slice(2 * m * k, 2 * m * (k + 1))
  const probabilities = new Float64Array(m)
  for (let j = 0; j < m; j++) {
    const re = amplitudes[2 * j] ?? 0
    const im = amplitudes[2 * j + 1] ?? 0
    probabilities[j] = re * re + im * im
  }
  return {
    bloch: frames.bloch.slice(3 * n * k, 3 * n * (k + 1)),
    outcomes: { indices: frames.indices, amplitudes, probabilities },
  }
}

/** Which part of the timeline `elapsed` falls in. */
export function timeline(
  elapsed: number,
  unitaryMs: number,
  measureMs: number,
): { phase: 'unitary'; t: number } | { phase: 'measure'; stage: MeasureStage } | null {
  if (elapsed < unitaryMs) return { phase: 'unitary', t: elapsed / unitaryMs }
  if (measureMs <= 0) return null
  let at = (elapsed - unitaryMs) / measureMs
  if (at >= 1) return null
  for (const [stage, share] of STAGES) {
    if (at < share) return { phase: 'measure', stage }
    at -= share
  }
  return null
}

/**
 * Plays the transition whenever the player moves exactly one step forward within the same run.
 * Uses the debounced circuit and its run, so the worker recomputes the same states.
 */
export function useStepAnimation(
  circuit: Circuit | null,
  seed: number,
  result: RunSummary | undefined,
): void {
  const client = useSimulationClient()
  const total = result?.columns.length ?? 1
  const step = usePlayer((s) => currentStep(s, total))
  const speed = usePlayer((s) => s.speed)
  const previous = useRef({ step, result })
  const inputs = useRef({ circuit, seed, speed })

  useEffect(() => {
    inputs.current = { circuit, seed, speed }
  }, [circuit, seed, speed])

  useEffect(() => {
    const from = previous.current
    previous.current = { step, result }
    const show = useAnimation.getState().show
    const { circuit: c, seed: s, speed: v } = inputs.current
    const r = result
    const matches = c && r && r.columns.length === c.columns.length + 1
    // Only the player's own moves animate: a new run (an edit) that moves the step does not.
    const moved = step === from.step + 1 && result === from.result
    if (!moved || !c || !r || !matches || prefersReducedMotion()) {
      show(null)
      return undefined
    }
    const column = step - 1
    const operations = c.columns[column] ?? []
    const measurements = r.columns[step]?.measurements ?? []
    const before = r.columns[step - 1]
    const hasUnitary = operations.some((op) => op.kind !== 'measure')
    if (!before || (!hasUnitary && measurements.length === 0)) {
      show(null)
      return undefined
    }
    const budget = Math.min(MAX_DURATION_MS, (STEP_MS / v) * STEP_SHARE)
    const unitaryMs = hasUnitary ? (measurements.length > 0 ? budget * 0.55 : budget) : 0
    const measureMs = measurements.length > 0 ? budget - unitaryMs : 0

    let raf = 0
    let cancelled = false
    let job: { id: number } | undefined
    const requested = performance.now()

    const play = (frames: TransitionFrames | null) => {
      const start = performance.now()
      // The state just before any measurement: the last unitary frame, or the previous step.
      const last = frames ? frameAt(frames, frames.count) : null
      const preMeasure = {
        bloch: last?.bloch ?? before.bloch,
        outcomes: last?.outcomes ?? before.outcomes,
      }
      const tick = () => {
        if (cancelled) return
        const at = timeline(performance.now() - start, unitaryMs, measureMs)
        if (!at) {
          show(null)
          return
        }
        if (at.phase === 'unitary' && frames) {
          const k = Math.min(frames.count, Math.round(at.t * frames.count))
          show({
            step,
            phase: 'unitary',
            t: at.t,
            ...frameAt(frames, k),
            stage: null,
            measurements,
          })
        } else if (at.phase === 'measure') {
          const collapsed = at.stage === 'collapse'
          show({
            step,
            phase: 'measure',
            t: 1,
            bloch: collapsed ? null : preMeasure.bloch,
            outcomes: collapsed ? null : preMeasure.outcomes,
            stage: at.stage,
            measurements,
          })
        }
        raf = requestAnimationFrame(tick)
      }
      tick()
    }

    if (hasUnitary) {
      const request = client.frames(c, s, column, frameCount(c.numQubits))
      job = request
      request.promise.then(
        (frames) => {
          // Too slow (a large register): skip rather than start late.
          if (cancelled) return
          if (performance.now() - requested > budget * 0.5) show(null)
          else play(frames)
        },
        (error: unknown) => {
          if (!(error instanceof SupersededError)) console.error(error)
        },
      )
    } else {
      play(null)
    }

    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      if (job) client.cancel(job.id)
    }
  }, [client, step, result])
}
