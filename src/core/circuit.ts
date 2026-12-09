import { GATES, type GateId, isGateId } from './gates'
import { MAX_QUBITS } from './state-vector'

/**
 * Circuit model: a register of qubits and a sequence of columns (time steps). Operations in one
 * column act on disjoint qubits, so their order inside the column does not matter.
 */

export interface GateOperation {
  readonly kind: 'gate'
  readonly gate: GateId
  readonly target: number
  /** Qubits that must all be |1⟩ for the gate to act. */
  readonly controls?: readonly number[]
  /** Angles, in the order of `GATES[gate].params`. */
  readonly params?: readonly number[]
}

export interface SwapOperation {
  readonly kind: 'swap'
  readonly targets: readonly [number, number]
  readonly controls?: readonly number[]
}

export interface MeasureOperation {
  readonly kind: 'measure'
  readonly target: number
}

export type Operation = GateOperation | SwapOperation | MeasureOperation

export interface Circuit {
  readonly numQubits: number
  readonly columns: readonly (readonly Operation[])[]
}

export const CIRCUIT_FORMAT = 'quantum-circuit'
export const CIRCUIT_FORMAT_VERSION = 1

/** Every qubit an operation touches. */
export function operationQubits(op: Operation): number[] {
  switch (op.kind) {
    case 'gate':
      return [op.target, ...(op.controls ?? [])]
    case 'swap':
      return [...op.targets, ...(op.controls ?? [])]
    case 'measure':
      return [op.target]
  }
}

export function emptyCircuit(numQubits: number): Circuit {
  return { numQubits, columns: [] }
}

/** Returns human-readable problems; an empty list means the circuit is valid. */
export function validateCircuit(circuit: Circuit): string[] {
  const problems: string[] = []
  const n = circuit.numQubits
  if (!Number.isInteger(n) || n < 1 || n > MAX_QUBITS) {
    problems.push(`Qubit count must be an integer from 1 to ${MAX_QUBITS}, got ${String(n)}`)
    return problems
  }

  circuit.columns.forEach((column, c) => {
    const used = new Set<number>()
    column.forEach((op, k) => {
      const where = `column ${c}, operation ${k}`
      if (op.kind === 'gate') {
        if (!isGateId(op.gate)) {
          problems.push(`${where}: unknown gate ${String(op.gate)}`)
        } else {
          const expected = GATES[op.gate].params.length
          const params = op.params ?? []
          if (params.length !== expected) {
            problems.push(
              `${where}: ${op.gate} takes ${expected} parameter(s), got ${params.length}`,
            )
          } else if (!params.every(Number.isFinite)) {
            problems.push(`${where}: parameters must be finite numbers`)
          }
        }
      }
      for (const q of operationQubits(op)) {
        if (!Number.isInteger(q) || q < 0 || q >= n) {
          problems.push(`${where}: qubit ${String(q)} is outside 0…${n - 1}`)
        } else if (used.has(q)) {
          problems.push(`${where}: qubit ${q} is already used in this column`)
        } else {
          used.add(q)
        }
      }
    })
  })
  return problems
}

export function assertValidCircuit(circuit: Circuit): void {
  const problems = validateCircuit(circuit)
  if (problems.length > 0) throw new RangeError(`Invalid circuit: ${problems.join('; ')}`)
}

/** Serialises to the versioned JSON format. */
export function serializeCircuit(circuit: Circuit): string {
  return JSON.stringify({
    format: CIRCUIT_FORMAT,
    version: CIRCUIT_FORMAT_VERSION,
    numQubits: circuit.numQubits,
    columns: circuit.columns,
  })
}

export type ParseResult = { ok: true; circuit: Circuit } | { ok: false; errors: string[] }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isIntArray = (value: unknown): value is number[] =>
  Array.isArray(value) && value.every((x) => typeof x === 'number')

function parseOperation(raw: unknown, where: string, errors: string[]): Operation | undefined {
  if (!isRecord(raw)) {
    errors.push(`${where}: expected an object`)
    return undefined
  }
  const controls = raw['controls']
  if (controls !== undefined && !isIntArray(controls)) {
    errors.push(`${where}: controls must be an array of numbers`)
    return undefined
  }
  const withControls = controls === undefined ? {} : { controls }

  switch (raw['kind']) {
    case 'gate': {
      const { gate, target, params } = raw
      if (typeof gate !== 'string' || typeof target !== 'number') {
        errors.push(`${where}: a gate needs "gate" and "target"`)
        return undefined
      }
      if (params !== undefined && !isIntArray(params)) {
        errors.push(`${where}: params must be an array of numbers`)
        return undefined
      }
      if (!isGateId(gate)) {
        errors.push(`${where}: unknown gate ${gate}`)
        return undefined
      }
      return { kind: 'gate', gate, target, ...withControls, ...(params ? { params } : {}) }
    }
    case 'swap': {
      const { targets } = raw
      if (!isIntArray(targets) || targets.length !== 2) {
        errors.push(`${where}: a swap needs two "targets"`)
        return undefined
      }
      return { kind: 'swap', targets: [targets[0], targets[1]], ...withControls }
    }
    case 'measure': {
      const { target } = raw
      if (typeof target !== 'number') {
        errors.push(`${where}: a measurement needs "target"`)
        return undefined
      }
      return { kind: 'measure', target }
    }
    default:
      errors.push(`${where}: unknown operation kind ${String(raw['kind'])}`)
      return undefined
  }
}

/** Parses and validates untrusted JSON (files, URLs, local storage). */
export function parseCircuit(json: string): ParseResult {
  let data: unknown
  try {
    data = JSON.parse(json)
  } catch {
    return { ok: false, errors: ['Not valid JSON'] }
  }
  if (!isRecord(data) || data['format'] !== CIRCUIT_FORMAT) {
    return { ok: false, errors: [`Not a ${CIRCUIT_FORMAT} document`] }
  }
  if (data['version'] !== CIRCUIT_FORMAT_VERSION) {
    return { ok: false, errors: [`Unsupported format version ${String(data['version'])}`] }
  }
  const { numQubits, columns } = data
  if (typeof numQubits !== 'number' || !Array.isArray(columns)) {
    return { ok: false, errors: ['Expected "numQubits" and "columns"'] }
  }

  const errors: string[] = []
  const parsed: Operation[][] = columns.map((column: unknown, c) => {
    if (!Array.isArray(column)) {
      errors.push(`column ${c}: expected an array`)
      return []
    }
    return column
      .map((op: unknown, k) => parseOperation(op, `column ${c}, operation ${k}`, errors))
      .filter((op): op is Operation => op !== undefined)
  })
  if (errors.length > 0) return { ok: false, errors }

  const circuit: Circuit = { numQubits, columns: parsed }
  const problems = validateCircuit(circuit)
  return problems.length > 0 ? { ok: false, errors: problems } : { ok: true, circuit }
}
