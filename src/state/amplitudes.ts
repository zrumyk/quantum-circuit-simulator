import type { Outcomes } from '../worker/protocol'

/** Registers up to this many qubits show every basis state's amplitude (decision: n ≤ 6). */
export const FULL_AMPLITUDES_MAX_QUBITS = 6
/** Larger registers show this many of the largest amplitudes. */
export const TOP_AMPLITUDES = 16

export interface AmplitudeEntry {
  readonly index: number
  readonly re: number
  readonly im: number
  readonly probability: number
  /** Argument of the amplitude in [0, 2π); 0 when the amplitude is zero. */
  readonly phase: number
}

export interface AmplitudeData {
  readonly numQubits: number
  /** Sorted by basis-state index. */
  readonly entries: readonly AmplitudeEntry[]
  /** Non-zero amplitudes not shown (large registers). */
  readonly hidden: number
  /** The worker itself listed only the most likely outcomes. */
  readonly truncated: boolean
}

const NEGLIGIBLE = 1e-12

/** The phase of a complex number in [0, 2π), 0 for (almost) zero. */
export function phaseOf(re: number, im: number): number {
  if (re * re + im * im < NEGLIGIBLE) return 0
  const angle = Math.atan2(im, re)
  return angle < 0 ? angle + 2 * Math.PI : angle
}

function entry(index: number, re: number, im: number): AmplitudeEntry {
  return { index, re, im, probability: re * re + im * im, phase: phaseOf(re, im) }
}

/**
 * The amplitudes to draw: every basis state (zeros included) for small registers, otherwise the
 * `limit` largest ones.
 */
export function amplitudeData(
  outcomes: Pick<Outcomes, 'indices' | 'amplitudes' | 'truncated'>,
  numQubits: number,
  limit = TOP_AMPLITUDES,
): AmplitudeData {
  const { indices, amplitudes } = outcomes
  const listed = Array.from(indices, (index, k) =>
    entry(index, amplitudes[2 * k] ?? 0, amplitudes[2 * k + 1] ?? 0),
  )
  if (numQubits <= FULL_AMPLITUDES_MAX_QUBITS) {
    const all = Array.from({ length: 2 ** numQubits }, (_, index) => entry(index, 0, 0))
    for (const e of listed) all[e.index] = e
    return { numQubits, entries: all, hidden: 0, truncated: outcomes.truncated }
  }
  const kept =
    listed.length > limit
      ? listed
          .toSorted((a, b) => b.probability - a.probability)
          .slice(0, limit)
          .toSorted((a, b) => a.index - b.index)
      : listed
  return {
    numQubits,
    entries: kept,
    hidden: listed.length - kept.length,
    truncated: outcomes.truncated,
  }
}
