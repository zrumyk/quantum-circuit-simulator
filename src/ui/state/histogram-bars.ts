import { basisLabel } from '../../core/state-vector'
import type { ColumnSummary } from '../../worker/protocol'

/** Up to this many qubits every basis state gets a bar, including impossible ones. */
const ALL_STATES_MAX_QUBITS = 4
/** At most this many bars; beyond it the most likely outcomes are shown. */
const MAX_BARS = 32
/** Height of the bars at 100 %, in CSS pixels. */
export const CHART_HEIGHT = 160

interface Bar {
  readonly label: string
  readonly probability: number
}

/** The bars to draw: every basis state for small registers, else the likeliest outcomes. */
export function histogramBars(
  summary: ColumnSummary,
  numQubits: number,
): { bars: Bar[]; total: number } {
  const { indices, probabilities } = summary.outcomes
  if (numQubits <= ALL_STATES_MAX_QUBITS) {
    const all = new Float64Array(2 ** numQubits)
    indices.forEach((index, k) => {
      all[index] = probabilities[k] ?? 0
    })
    return {
      bars: Array.from(all, (p, index) => ({
        label: basisLabel(index, numQubits),
        probability: p,
      })),
      total: all.length,
    }
  }
  const outcomes = Array.from(indices, (index, k) => ({
    index,
    probability: probabilities[k] ?? 0,
  }))
  const kept =
    outcomes.length > MAX_BARS
      ? outcomes
          .toSorted((a, b) => b.probability - a.probability)
          .slice(0, MAX_BARS)
          .toSorted((a, b) => a.index - b.index)
      : outcomes
  return {
    bars: kept.map(({ index, probability }) => ({
      label: basisLabel(index, numQubits),
      probability,
    })),
    total: outcomes.length,
  }
}
