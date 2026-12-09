import { describe, expect, it } from 'vitest'
import { clampZoom } from '../../state/view'
import { COLUMN, fitZoom, geometry, LEFT, ROW, SLOT, TOP, visibleRange } from './geometry'

describe('circuit geometry', () => {
  it('scales rows and columns with the zoom and adds a sphere slot up close', () => {
    const middle = geometry(1)
    expect(middle.level).toBe('middle')
    expect(middle.slot).toBe(0)
    expect(middle.wireY(2)).toBe(TOP + 2 * ROW)
    expect(middle.columnX(0)).toBe(LEFT + COLUMN / 2)

    const close = geometry(2)
    expect(close.level).toBe('close')
    expect(close.column).toBe(2 * (COLUMN + SLOT))
    expect(close.slotX(0)).toBe(LEFT + 2 * COLUMN + SLOT)
    expect(geometry(0.4).level).toBe('far')
  })

  it('finds the visible range of rows or columns', () => {
    // Rows of 48 starting at 20; a 100-pixel viewport scrolled by 50.
    expect(visibleRange(50, 100, 20, 48, 20)).toEqual({ first: 0, last: 2 })
    expect(visibleRange(0, 10000, 0, 48, 5)).toEqual({ first: 0, last: 4 })
    expect(visibleRange(5000, 100, 0, 48, 5)).toEqual({ first: 4, last: 4 })
  })

  it('fits a circuit into a viewport', () => {
    // 20 qubits never fit a small viewport: the far level, at the minimum zoom.
    expect(fitZoom(600, 200, 10, 20, clampZoom)).toBe(0.3)
    // A tiny circuit in a big viewport gets the close level.
    expect(fitZoom(2000, 1000, 3, 2, clampZoom)).toBeGreaterThanOrEqual(1.5)
    // Something in between stays at the middle level.
    const middle = fitZoom(900, 500, 10, 5, clampZoom)
    expect(middle).toBeGreaterThanOrEqual(0.65)
    expect(middle).toBeLessThan(1.5)
  })
})
