import { describe, expect, it } from 'vitest'
import {
  assertValidCircuit,
  type Circuit,
  CIRCUIT_FORMAT,
  emptyCircuit,
  operationQubits,
  parseCircuit,
  serializeCircuit,
  validateCircuit,
} from './circuit'

const bell: Circuit = {
  numQubits: 2,
  columns: [
    [{ kind: 'gate', gate: 'H', target: 0 }],
    [{ kind: 'gate', gate: 'X', target: 1, controls: [0] }],
    [
      { kind: 'measure', target: 0 },
      { kind: 'measure', target: 1 },
    ],
  ],
}

describe('circuit model', () => {
  it('lists the qubits an operation touches', () => {
    expect(operationQubits({ kind: 'gate', gate: 'X', target: 2, controls: [0, 1] })).toEqual([
      2, 0, 1,
    ])
    expect(operationQubits({ kind: 'swap', targets: [0, 3], controls: [1] })).toEqual([0, 3, 1])
    expect(operationQubits({ kind: 'measure', target: 1 })).toEqual([1])
  })

  it('accepts a valid circuit', () => {
    expect(validateCircuit(bell)).toEqual([])
    expect(validateCircuit(emptyCircuit(3))).toEqual([])
    expect(() => assertValidCircuit(bell)).not.toThrow()
  })

  it('reports every problem', () => {
    const bad: Circuit = {
      numQubits: 2,
      columns: [
        [
          { kind: 'gate', gate: 'H', target: 0 },
          { kind: 'gate', gate: 'X', target: 1, controls: [0] },
        ],
        [{ kind: 'gate', gate: 'RX', target: 2 }],
        [{ kind: 'gate', gate: 'RZ', target: 0, params: [Number.POSITIVE_INFINITY] }],
      ],
    }
    const problems = validateCircuit(bad)
    expect(problems).toHaveLength(4)
    expect(problems.join('\n')).toMatch(/already used/)
    expect(problems.join('\n')).toMatch(/takes 1 parameter/)
    expect(problems.join('\n')).toMatch(/outside 0…1/)
    expect(problems.join('\n')).toMatch(/finite/)
    expect(() => assertValidCircuit(bad)).toThrow(RangeError)
    expect(validateCircuit(emptyCircuit(0))).toHaveLength(1)
  })
})

const doc = (body: object) => JSON.stringify({ format: CIRCUIT_FORMAT, version: 1, ...body })

describe('JSON format', () => {
  it('round-trips through serialisation', () => {
    const withParams: Circuit = {
      numQubits: 3,
      columns: [
        [{ kind: 'gate', gate: 'U', target: 2, params: [0.1, 0.2, 0.3] }],
        [{ kind: 'swap', targets: [0, 1], controls: [2] }],
      ],
    }
    for (const circuit of [bell, withParams, emptyCircuit(1)]) {
      expect(parseCircuit(serializeCircuit(circuit))).toEqual({ ok: true, circuit })
    }
    expect(JSON.parse(serializeCircuit(bell))).toMatchObject({ format: CIRCUIT_FORMAT, version: 1 })
  })

  it('rejects malformed input with readable errors', () => {
    const cases: [string, RegExp][] = [
      ['{', /Not valid JSON/],
      ['[]', /Not a quantum-circuit/],
      [JSON.stringify({ format: CIRCUIT_FORMAT, version: 2 }), /Unsupported format version 2/],
      [doc({ numQubits: 1 }), /numQubits.*columns/],
      [doc({ numQubits: 1, columns: [{}] }), /column 0: expected an array/],
      [doc({ numQubits: 1, columns: [[{ kind: 'teleport' }]] }), /unknown operation kind/],
      [
        doc({ numQubits: 1, columns: [[{ kind: 'gate', gate: 'Q', target: 0 }]] }),
        /unknown gate Q/,
      ],
      [
        doc({ numQubits: 1, columns: [[{ kind: 'gate', gate: 'H' }]] }),
        /needs "gate" and "target"/,
      ],
      [doc({ numQubits: 2, columns: [[{ kind: 'swap', targets: [0] }]] }), /two "targets"/],
      [doc({ numQubits: 1, columns: [[{ kind: 'measure' }]] }), /needs "target"/],
      [
        doc({ numQubits: 2, columns: [[{ kind: 'gate', gate: 'X', target: 0, controls: 'x' }]] }),
        /controls must be/,
      ],
      [doc({ numQubits: 1, columns: [[{ kind: 'gate', gate: 'X', target: 4 }]] }), /outside/],
    ]
    for (const [json, pattern] of cases) {
      const result = parseCircuit(json)
      const errors = result.ok ? [] : result.errors
      expect(result.ok, json).toBe(false)
      expect(errors.join('\n'), json).toMatch(pattern)
    }
  })
})
