import type { Operation } from '../../core/circuit'
import type { GateId } from '../../core/gates'
import { PALETTE_GROUPS, type PaletteGroupId } from '../../state/palette'

/** Colour family of a gate, by its palette group. */
export function gateGroup(op: Operation): PaletteGroupId {
  if (op.kind === 'measure') return 'measurement'
  if (op.kind === 'swap' || (op.controls?.length ?? 0) > 0) return 'multi'
  const id: GateId = op.gate
  return PALETTE_GROUPS.find((g) => (g.items as readonly string[]).includes(id))?.id ?? 'basic'
}

/** Stroke and text colour per group (CSS variables in index.css). */
export const GROUP_STROKE: Readonly<Record<PaletteGroupId, string>> = {
  basic: 'stroke-gate-basic',
  phase: 'stroke-gate-phase',
  rotation: 'stroke-gate-rotation',
  multi: 'stroke-gate-basic',
  measurement: 'stroke-gate-measure',
}

export interface GlyphSize {
  readonly box: number
  readonly dot: number
  readonly plus: number
  readonly cross: number
  readonly font: number
}

export const FULL: GlyphSize = { box: 36, dot: 5, plus: 11, cross: 7, font: 13 }
export const COMPACT: GlyphSize = { box: 24, dot: 3.5, plus: 7, cross: 4.5, font: 10 }
