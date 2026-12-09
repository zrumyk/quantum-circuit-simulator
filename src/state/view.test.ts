import { beforeEach, describe, expect, it } from 'vitest'
import { clampZoom, detailLevel, useView, visibleQubitList, ZOOM_MAX, ZOOM_MIN } from './view'

beforeEach(() => useView.setState({ zoom: 1, visibleQubits: null, visibleColumns: null }))

describe('view store', () => {
  it('maps the zoom to three detail levels', () => {
    expect(detailLevel(0.3)).toBe('far')
    expect(detailLevel(0.64)).toBe('far')
    expect(detailLevel(0.65)).toBe('middle')
    expect(detailLevel(1.49)).toBe('middle')
    expect(detailLevel(1.5)).toBe('close')
  })

  it('keeps the zoom within its limits', () => {
    expect(clampZoom(100)).toBe(ZOOM_MAX)
    expect(clampZoom(0)).toBe(ZOOM_MIN)
    expect(clampZoom(Number.NaN)).toBe(1)
    useView.getState().zoomBy(10)
    expect(useView.getState().zoom).toBe(ZOOM_MAX)
  })

  it('keeps the visible ranges and lists the visible qubits', () => {
    const qubits = { first: 2, last: 4 }
    useView.getState().setVisible(qubits, { first: 0, last: 3 })
    const before = useView.getState()
    useView.getState().setVisible({ first: 2, last: 4 }, { first: 0, last: 3 })
    // Equal ranges do not notify subscribers.
    expect(useView.getState()).toBe(before)
    expect(visibleQubitList(before.visibleQubits, 10)).toEqual([2, 3, 4])
    expect(visibleQubitList(null, 3)).toEqual([0, 1, 2])
    expect(visibleQubitList({ first: 1, last: 9 }, 3)).toEqual([1, 2])
  })
})
