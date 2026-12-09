import {
  abs2,
  add,
  approxEqual,
  type Complex,
  complex,
  conj,
  expi,
  mul,
  ONE,
  ZERO,
} from './complex'

/**
 * A 2×2 complex matrix in row-major order: [[m0, m1], [m2, m3]].
 * Every single-qubit gate is one of these; multi-qubit gates are built by adding controls.
 */
export type Matrix2 = readonly [Complex, Complex, Complex, Complex]

export type FixedGateId = 'I' | 'X' | 'Y' | 'Z' | 'H' | 'S' | 'Sdg' | 'T' | 'Tdg' | 'SX' | 'SXdg'
export type ParametricGateId = 'RX' | 'RY' | 'RZ' | 'P' | 'U'
export type GateId = FixedGateId | ParametricGateId

export interface GateInfo {
  readonly id: GateId
  /** Conventional symbol as drawn on a circuit. */
  readonly symbol: string
  /** Names of the angle parameters, in order. Empty for fixed gates. */
  readonly params: readonly string[]
}

function info(id: GateId, symbol: string, params: readonly string[] = []): GateInfo {
  return { id, symbol, params }
}

/** Catalogue of all single-qubit gates the engine knows. */
export const GATES: Readonly<Record<GateId, GateInfo>> = {
  I: info('I', 'I'),
  X: info('X', 'X'),
  Y: info('Y', 'Y'),
  Z: info('Z', 'Z'),
  H: info('H', 'H'),
  S: info('S', 'S'),
  Sdg: info('Sdg', 'S†'),
  T: info('T', 'T'),
  Tdg: info('Tdg', 'T†'),
  SX: info('SX', '√X'),
  SXdg: info('SXdg', '√X†'),
  RX: info('RX', 'Rx', ['theta']),
  RY: info('RY', 'Ry', ['theta']),
  RZ: info('RZ', 'Rz', ['theta']),
  P: info('P', 'P', ['phi']),
  U: info('U', 'U', ['theta', 'phi', 'lambda']),
}

export const GATE_IDS = Object.keys(GATES) as GateId[]

export function isGateId(value: unknown): value is GateId {
  return typeof value === 'string' && Object.hasOwn(GATES, value)
}

const H = Math.SQRT1_2

const FIXED: Readonly<Record<FixedGateId, Matrix2>> = {
  I: [ONE, ZERO, ZERO, ONE],
  X: [ZERO, ONE, ONE, ZERO],
  Y: [ZERO, complex(0, -1), complex(0, 1), ZERO],
  Z: [ONE, ZERO, ZERO, complex(-1)],
  H: [complex(H), complex(H), complex(H), complex(-H)],
  S: [ONE, ZERO, ZERO, complex(0, 1)],
  Sdg: [ONE, ZERO, ZERO, complex(0, -1)],
  T: [ONE, ZERO, ZERO, expi(Math.PI / 4)],
  Tdg: [ONE, ZERO, ZERO, expi(-Math.PI / 4)],
  SX: [complex(0.5, 0.5), complex(0.5, -0.5), complex(0.5, -0.5), complex(0.5, 0.5)],
  SXdg: [complex(0.5, -0.5), complex(0.5, 0.5), complex(0.5, 0.5), complex(0.5, -0.5)],
}

/** OpenQASM U(θ, φ, λ). Every single-qubit unitary equals some U up to a global phase. */
export function uMatrix(theta: number, phi: number, lambda: number): Matrix2 {
  const c = Math.cos(theta / 2)
  const s = Math.sin(theta / 2)
  return [
    complex(c),
    mul(expi(lambda), complex(-s)),
    mul(expi(phi), complex(s)),
    mul(expi(phi + lambda), complex(c)),
  ]
}

/** Matrix of a gate. Parametric gates need exactly as many angles as `GATES[id].params`. */
export function gateMatrix(id: GateId, params: readonly number[] = []): Matrix2 {
  const expected = GATES[id].params.length
  if (params.length !== expected) {
    throw new RangeError(`Gate ${id} takes ${expected} parameter(s), got ${params.length}`)
  }
  if (!params.every(Number.isFinite)) {
    throw new RangeError(`Gate ${id} parameters must be finite numbers`)
  }
  const [a = 0, b = 0, c = 0] = params
  switch (id) {
    case 'RX': {
      const cos = Math.cos(a / 2)
      const sin = Math.sin(a / 2)
      return [complex(cos), complex(0, -sin), complex(0, -sin), complex(cos)]
    }
    case 'RY': {
      const cos = Math.cos(a / 2)
      const sin = Math.sin(a / 2)
      return [complex(cos), complex(-sin), complex(sin), complex(cos)]
    }
    case 'RZ':
      return [expi(-a / 2), ZERO, ZERO, expi(a / 2)]
    case 'P':
      return [ONE, ZERO, ZERO, expi(a)]
    case 'U':
      return uMatrix(a, b, c)
    default:
      return FIXED[id]
  }
}

export function multiply2(a: Matrix2, b: Matrix2): Matrix2 {
  return [
    add(mul(a[0], b[0]), mul(a[1], b[2])),
    add(mul(a[0], b[1]), mul(a[1], b[3])),
    add(mul(a[2], b[0]), mul(a[3], b[2])),
    add(mul(a[2], b[1]), mul(a[3], b[3])),
  ]
}

/** Conjugate transpose U†. */
export function adjoint2(m: Matrix2): Matrix2 {
  return [conj(m[0]), conj(m[2]), conj(m[1]), conj(m[3])]
}

export function matricesApproxEqual(a: Matrix2, b: Matrix2, tolerance?: number): boolean {
  return a.every((entry, k) => approxEqual(entry, b[k], tolerance))
}

/** True when U†U = I within the tolerance. */
export function isUnitary(m: Matrix2, tolerance = 1e-10): boolean {
  return matricesApproxEqual(multiply2(adjoint2(m), m), FIXED.I, tolerance)
}

/**
 * True when the matrices differ only by a global phase, i.e. describe the same physical gate.
 */
export function equalUpToGlobalPhase(a: Matrix2, b: Matrix2, tolerance = 1e-10): boolean {
  // Pick the largest entry of b to estimate the phase factor a = e^{iφ}·b.
  let pivot = 0
  for (let k = 1; k < 4; k++) if (abs2(b[k]) > abs2(b[pivot])) pivot = k
  const bp = b[pivot]
  const ap = a[pivot]
  const denom = abs2(bp)
  if (denom < tolerance) return false
  const ratio = mul(ap, complex(bp.re / denom, -bp.im / denom))
  if (Math.abs(abs2(ratio) - 1) > tolerance * 10) return false
  return a.every((entry, k) => approxEqual(entry, mul(ratio, b[k]), tolerance))
}
