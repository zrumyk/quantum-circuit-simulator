import { describe, expect, it } from 'vitest'
import { phaseColor, phaseHue } from '../state/phase-color'
import { formatComplex, formatReal } from './format'

describe('math formatting', () => {
  it('formats reals briefly', () => {
    expect(formatReal(Math.SQRT1_2)).toBe('0.707')
    expect(formatReal(-0.0001)).toBe('0')
    expect(formatReal(-0.5)).toBe('−0.5')
    expect(formatReal(1)).toBe('1')
  })

  it('formats complex numbers', () => {
    expect(formatComplex(0.5, 0.5)).toBe('0.5 + 0.5i')
    expect(formatComplex(0, -1)).toBe('−i')
    expect(formatComplex(0, 0.25)).toBe('0.25i')
    expect(formatComplex(-0.75, -0.75)).toBe('−0.75 − 0.75i')
    expect(formatComplex(0, 0)).toBe('0')
  })
})

describe('phase colour', () => {
  it('is cyclic', () => {
    expect(phaseHue(0)).toBe(phaseHue(2 * Math.PI))
    expect(phaseHue(Math.PI)).toBeCloseTo(70, 10)
    expect(phaseHue(-Math.PI / 2)).toBeCloseTo(160, 10)
    expect(phaseColor(0)).toContain('oklch(0.6 0.15 250.0)')
  })
})
