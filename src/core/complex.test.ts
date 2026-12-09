import { describe, expect, it } from 'vitest'
import {
  abs,
  abs2,
  add,
  approxEqual,
  arg,
  complex,
  conj,
  expi,
  format,
  fromPolar,
  I,
  mul,
  ONE,
  scale,
  sub,
} from './complex'

describe('complex arithmetic', () => {
  it('adds, subtracts and scales component-wise', () => {
    expect(add(complex(1, 2), complex(3, -1))).toEqual(complex(4, 1))
    expect(sub(complex(1, 2), complex(3, -1))).toEqual(complex(-2, 3))
    expect(scale(complex(1, -2), 3)).toEqual(complex(3, -6))
  })

  it('multiplies with i² = -1', () => {
    expect(mul(I, I)).toEqual(complex(-1, 0))
    expect(mul(complex(1, 2), complex(3, 4))).toEqual(complex(-5, 10))
  })

  it('conjugates and measures magnitude', () => {
    const z = complex(3, -4)
    expect(conj(z)).toEqual(complex(3, 4))
    expect(abs2(z)).toBe(25)
    expect(abs(z)).toBe(5)
    expect(abs2(mul(z, conj(z)))).toBe(625)
  })

  it('converts between polar and rectangular form', () => {
    expect(approxEqual(expi(Math.PI / 2), I)).toBe(true)
    expect(approxEqual(expi(0), ONE)).toBe(true)
    const z = fromPolar(2, Math.PI / 3)
    expect(abs(z)).toBeCloseTo(2, 12)
    expect(arg(z)).toBeCloseTo(Math.PI / 3, 12)
  })

  it('formats for debugging', () => {
    expect(format(complex(0.5, -0.25), 2)).toBe('0.50-0.25i')
    expect(format(complex(1, 0), 1)).toBe('1.0+0.0i')
  })
})
