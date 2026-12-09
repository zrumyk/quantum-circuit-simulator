import type { Operation } from '../../core/circuit'
import { GATES } from '../../core/gates'
import type { Messages } from '../../i18n/messages'

export const qubitName = (q: number) => `q${q}`

/** One readable sentence per operation, for screen readers. */
export function describeOperation(op: Operation, t: Messages): string {
  const list = (qubits: readonly number[]) => qubits.map(qubitName).join(t.circuit.and)
  switch (op.kind) {
    case 'gate': {
      const base = t.circuit.gate(GATES[op.gate].symbol, qubitName(op.target))
      return op.controls?.length ? t.circuit.controlled(base, list(op.controls)) : base
    }
    case 'swap': {
      const base = t.circuit.swap(qubitName(op.targets[0]), qubitName(op.targets[1]))
      return op.controls?.length ? t.circuit.controlled(base, list(op.controls)) : base
    }
    case 'measure':
      return t.circuit.measure(qubitName(op.target))
  }
}
