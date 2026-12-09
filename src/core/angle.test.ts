import { describe, expect, it } from 'vitest'
import { formatAngle, parseAngle } from './angle'

const PI = Math.PI

describe('angles', () => {
  it('formats fractions of π', () => {
    expect(formatAngle(0)).toBe('0')
    expect(formatAngle(PI)).toBe('π')
    expect(formatAngle(PI / 2)).toBe('π/2')
    expect(formatAngle((3 * PI) / 4)).toBe('3π/4')
    expect(formatAngle(-PI / 8)).toBe('−π/8')
    expect(formatAngle(2 * PI)).toBe('2π')
    expect(formatAngle(PI / 3)).toBe('π/3')
  })

  it('formats other angles as radians', () => {
    expect(formatAngle(0.5)).toBe('0.5')
    expect(formatAngle(1.23456)).toBe('1.235')
    expect(formatAngle(-0.25)).toBe('−0.25')
  })

  it('parses π expressions', () => {
    expect(parseAngle('π')).toBeCloseTo(PI)
    expect(parseAngle('pi/2')).toBeCloseTo(PI / 2)
    expect(parseAngle('3π/4')).toBeCloseTo((3 * PI) / 4)
    expect(parseAngle('-PI / 8')).toBeCloseTo(-PI / 8)
    expect(parseAngle('−π/8')).toBeCloseTo(-PI / 8)
    expect(parseAngle('2*pi/3')).toBeCloseTo((2 * PI) / 3)
    expect(parseAngle('2(π/3)')).toBeCloseTo((2 * PI) / 3)
    expect(parseAngle('pi/2 + 0.1')).toBeCloseTo(PI / 2 + 0.1)
    expect(parseAngle('(1 - 0.5) × π')).toBeCloseTo(PI / 2)
  })

  it('parses radians and degrees', () => {
    expect(parseAngle('0.5')).toBe(0.5)
    expect(parseAngle('.25')).toBe(0.25)
    expect(parseAngle('1e-1')).toBeCloseTo(0.1)
    expect(parseAngle('90°')).toBeCloseTo(PI / 2)
    expect(parseAngle('45 deg')).toBeCloseTo(PI / 4)
  })

  it('rejects invalid input', () => {
    for (const text of ['', ' ', 'abc', 'pi/', '(pi', '1/0', '2 3 +', '°', 'π)']) {
      expect(parseAngle(text), text).toBeNull()
    }
  })

  it('round-trips the formatted fractions', () => {
    for (const angle of [0, PI, -PI / 2, (5 * PI) / 6, PI / 16, 7]) {
      expect(parseAngle(formatAngle(angle))).toBeCloseTo(angle, 3)
    }
  })
})
