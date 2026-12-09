import { applyMatrix, applySwapSubspace } from './apply'
import type { GateOperation, Operation, SwapOperation } from './circuit'
import { arg, complex, expi, mul } from './complex'
import { gateMatrix, type GateId, type Matrix2 } from './gates'
import { cloneState, type StateVector } from './state-vector'

/**
 * Fractional gate powers Uᵗ, t ∈ [0, 1], for animating a step along the real path from the
 * state before a gate to the state after it. Every intermediate frame is a genuine quantum
 * state, reached by the unitary Uᵗ.
 *
 * Any 2×2 unitary is U = e^{iα}·(cos φ·I − i·sin φ·n·σ): a global phase times a rotation of
 * the Bloch sphere by 2φ about the axis n. Then Uᵗ = e^{iαt}·(cos φt·I − i·sin φt·n·σ). The
 * branch is chosen so that 2φ ≤ π, i.e. the shortest rotation that reaches U.
 */
export function matrixPower(matrix: Matrix2, t: number): Matrix2 {
  if (!Number.isFinite(t)) throw new RangeError('Exponent must be a finite number')
  const [u0, u1, u2, u3] = matrix

  // det U = e^{2iα}; V = e^{-iα}·U is in SU(2).
  const det = complex(
    u0.re * u3.re - u0.im * u3.im - (u1.re * u2.re - u1.im * u2.im),
    u0.re * u3.im + u0.im * u3.re - (u1.re * u2.im + u1.im * u2.re),
  )
  let alpha = arg(det) / 2
  let phase = expi(-alpha)
  let a = mul(phase, u0)
  let b = mul(phase, u1)
  // V and −V differ by the phase e^{iπ}; take the one with Re tr V ≥ 0 (rotation by at most π).
  if (a.re < -1e-12) {
    alpha += Math.PI
    phase = expi(-alpha)
    a = mul(phase, u0)
    b = mul(phase, u1)
  }

  // V = [[cos φ − i·nz·sin φ, −i·(nx − i·ny)·sin φ], …]
  const vx = -b.im
  const vy = -b.re
  const vz = -a.im
  const sinPhi = Math.hypot(vx, vy, vz)
  const outerPhase = expi(alpha * t)
  if (sinPhi < 1e-12) {
    // A pure global phase: only e^{iαt} changes.
    return [outerPhase, complex(0), complex(0), outerPhase]
  }

  const phi = Math.atan2(sinPhi, a.re)
  const c = Math.cos(phi * t)
  const s = Math.sin(phi * t) / sinPhi
  const nx = vx * s
  const ny = vy * s
  const nz = vz * s
  // cos·I − i·(nx·X + ny·Y + nz·Z), with the sin factor already folded into n.
  const rotation: Matrix2 = [complex(c, -nz), complex(-ny, -nx), complex(ny, -nx), complex(c, nz)]
  return rotation.map((entry) => mul(outerPhase, entry)) as unknown as Matrix2
}

/** Gates whose single angle scales linearly: R(θ)ᵗ = R(tθ), following the angle the user set. */
const LINEAR_IN_ANGLE: ReadonlySet<GateId> = new Set<GateId>(['RX', 'RY', 'RZ', 'P'])

/**
 * The matrix of a gate raised to the power t. Rotation and phase gates follow their own angle
 * (Rz(2π)ᵗ visibly turns a full circle); other gates take the shortest rotation.
 */
export function gatePowerMatrix(id: GateId, params: readonly number[], t: number): Matrix2 {
  if (LINEAR_IN_ANGLE.has(id))
    return gateMatrix(
      id,
      params.map((p) => p * t),
    )
  return matrixPower(gateMatrix(id, params), t)
}

const PAULI_X = gateMatrix('X')

/** Applies a unitary operation raised to the power t, in place. Controls stay as they are. */
export function applyOperationPower(
  state: StateVector,
  op: GateOperation | SwapOperation,
  t: number,
): void {
  if (op.kind === 'gate') {
    const matrix = gatePowerMatrix(op.gate, op.params ?? [], t)
    applyMatrix(state, matrix, op.target, op.controls ?? [])
  } else {
    // SWAP acts as X on the |01⟩, |10⟩ subspace, so SWAPᵗ is Xᵗ there.
    applySwapSubspace(
      state,
      matrixPower(PAULI_X, t),
      op.targets[0],
      op.targets[1],
      op.controls ?? [],
    )
  }
}

/**
 * The state part-way through a column: every unitary operation raised to the power t.
 * Operations in a column act on disjoint qubits and commute, so this is the column's own
 * unitary raised to t. Measurements are not unitary and are skipped here: the collapse is shown
 * at the end of the step. `before` is not modified.
 */
export function interpolateColumn(
  before: StateVector,
  column: readonly Operation[],
  t: number,
): StateVector {
  const state = cloneState(before)
  for (const op of column) {
    if (op.kind !== 'measure') applyOperationPower(state, op, t)
  }
  return state
}
