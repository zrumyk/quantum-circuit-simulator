import type { Operation } from '../../core/circuit'
import { formatAngle } from '../../core/angle'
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

const names = (qubits: readonly number[]) => qubits.map(qubitName).join(',')

/** A compact label for captions: "H q0", "CNOT q0→q1", "Ry(π/2) q1", "SWAP q0↔q2". */
export function shortOperation(op: Operation, t: Messages): string {
  switch (op.kind) {
    case 'measure':
      return `${t.caption.measure} ${qubitName(op.target)}`
    case 'swap': {
      const swap = `${qubitName(op.targets[0])}↔${qubitName(op.targets[1])}`
      return op.controls?.length ? `CSWAP ${names(op.controls)}: ${swap}` : `SWAP ${swap}`
    }
    case 'gate': {
      const params = op.params?.length ? `(${op.params.map(formatAngle).join(', ')})` : ''
      const symbol = `${GATES[op.gate].symbol}${params}`
      const controls = op.controls ?? []
      const target = qubitName(op.target)
      if (controls.length === 0) return `${symbol} ${target}`
      if (op.gate === 'X' && controls.length === 1) return `CNOT ${names(controls)}→${target}`
      if (op.gate === 'X' && controls.length === 2) return `Toffoli ${names(controls)}→${target}`
      if (op.gate === 'Z') return `CZ ${names([...controls, op.target].toSorted((a, b) => a - b))}`
      return `C-${symbol} ${names(controls)}→${target}`
    }
  }
}
