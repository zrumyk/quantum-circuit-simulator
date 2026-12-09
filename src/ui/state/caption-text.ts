import type { Language } from '../../i18n/format'
import type { Messages } from '../../i18n/messages'
import type { Caption, StepEffect } from '../../state/captions'
import { qubitName, shortOperation } from '../circuit/describe'

function effectText(effect: StepEffect, t: Messages, language: Language): string {
  const list = (qubits: readonly number[]) => qubits.map(qubitName).join(t.circuit.and)
  const percent = new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 1 })
  switch (effect.type) {
    case 'measured':
      return t.caption.measured(
        effect.results
          .map((m) => `${qubitName(m.qubit)} = ${m.outcome} (${percent.format(m.probability)})`)
          .join(', '),
      )
    case 'entangled':
      return t.caption.entangled(list(effect.qubits), effect.qubits.length)
    case 'disentangled':
      return t.caption.disentangled(list(effect.qubits), effect.qubits.length)
    case 'superposition':
      return t.caption.superposition(list(effect.qubits), effect.qubits.length)
    case 'definite':
      return effect.qubits
        .map((q, k) => t.caption.definite(qubitName(q), effect.values[k] ?? 0))
        .join(', ')
    case 'phase':
      return t.caption.phase
    case 'probabilities':
      return t.caption.probabilities
    case 'unchanged':
      return t.caption.unchanged
  }
}

/** The caption as one sentence, e.g. "CNOT q0→q1: q1 and q0 are now entangled." */
export function captionText(caption: Caption, t: Messages, language: Language): string {
  switch (caption.type) {
    case 'initial':
      return t.caption.initial
    case 'empty':
      return t.caption.empty
    case 'step':
      return t.caption.step(
        caption.operations.map((op) => shortOperation(op, t)).join(', '),
        effectText(caption.effect, t, language),
      )
  }
}
