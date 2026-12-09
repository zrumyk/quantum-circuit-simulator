import { describe, expect, it } from 'vitest'
import { amplitudeData, phaseOf, TOP_AMPLITUDES } from './amplitudes'

const outcomes = (pairs: [number, number, number][], truncated = false) => ({
  indices: Uint32Array.from(pairs, ([i]) => i),
  amplitudes: Float64Array.from(pairs.flatMap(([, re, im]) => [re, im])),
  truncated,
})

describe('amplitude data', () => {
  it('measures phases in [0, 2π)', () => {
    expect(phaseOf(1, 0)).toBe(0)
    expect(phaseOf(0, 1)).toBeCloseTo(Math.PI / 2, 12)
    expect(phaseOf(-1, 0)).toBeCloseTo(Math.PI, 12)
    expect(phaseOf(0, -1)).toBeCloseTo((3 * Math.PI) / 2, 12)
    expect(phaseOf(0, 0)).toBe(0)
  })

  it('lists every basis state of a small register, zeros included', () => {
    const s = Math.SQRT1_2
    const data = amplitudeData(
      outcomes([
        [0, s, 0],
        [3, -s, 0],
      ]),
      2,
    )
    expect(data.entries.map((e) => e.index)).toEqual([0, 1, 2, 3])
    expect(data.entries[1]?.probability).toBe(0)
    expect(data.entries[3]?.probability).toBeCloseTo(0.5, 12)
    expect(data.entries[3]?.phase).toBeCloseTo(Math.PI, 12)
    expect(data.hidden).toBe(0)
  })

  it('keeps the largest amplitudes of a large register, sorted by index', () => {
    const pairs: [number, number, number][] = Array.from({ length: 40 }, (_, k) => [
      k * 3,
      (k + 1) / 100,
      0,
    ])
    const data = amplitudeData(outcomes(pairs, true), 10)
    expect(data.entries).toHaveLength(TOP_AMPLITUDES)
    expect(data.entries[0]?.index).toBe((40 - TOP_AMPLITUDES) * 3)
    expect(data.hidden).toBe(40 - TOP_AMPLITUDES)
    expect(data.truncated).toBe(true)
  })
})
