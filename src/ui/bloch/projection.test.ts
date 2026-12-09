import { describe, expect, it } from 'vitest'
import { blochAt, blochLength, project } from './projection'

describe('Bloch projection', () => {
  it('draws |0⟩ up, |1⟩ down and |+i⟩ to the right', () => {
    expect(project(0, 0, 1)).toEqual({ x: 0, y: -1 })
    expect(project(0, 0, -1)).toEqual({ x: 0, y: 1 })
    expect(project(0, 1, 0)).toEqual({ x: 1, y: 0 })
  })

  it('draws |+⟩ towards the viewer: down and to the left', () => {
    const p = project(1, 0, 0)
    expect(p.x).toBeLessThan(0)
    expect(p.y).toBeGreaterThan(0)
  })

  it('reads vectors and their length', () => {
    expect(blochAt([1, 2, 3, 0, 0.6, 0.8], 1)).toEqual([0, 0.6, 0.8])
    expect(blochLength(0, 0.6, 0.8)).toBeCloseTo(1, 12)
    expect(blochLength(0, 0, 0)).toBe(0)
  })
})
