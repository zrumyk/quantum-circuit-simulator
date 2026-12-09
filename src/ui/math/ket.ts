import { basisLabel } from '../../core/state-vector'
import type { AmplitudeData } from '../../state/amplitudes'
import { formatComplex } from './format'

/** Most terms written out in the ket. */
const MAX_TERMS = 12
const VISIBLE = 1e-9

/** The state written as a sum of basis states with their amplitudes. */
export function ketTerms(data: AmplitudeData): { text: string; more: number } {
  const terms = data.entries.filter((e) => e.probability > VISIBLE)
  const shown = terms.slice(0, MAX_TERMS)
  const text = shown
    .map((e, k) => {
      const value = formatComplex(e.re, e.im)
      const wrapped = value.includes(' ') ? `(${value})` : value
      const coefficient = wrapped === '1' ? '' : wrapped === '−1' ? '−' : wrapped
      const term = `${coefficient}|${basisLabel(e.index, data.numQubits)}⟩`
      if (k === 0) return term
      return term.startsWith('−') ? `− ${term.slice(1)}` : `+ ${term}`
    })
    .join(' ')
  return { text, more: terms.length - shown.length + data.hidden }
}
