import { create } from 'zustand'

/**
 * The circuit canvas view: a continuous zoom with three detail levels ("like a map"), and the
 * range of qubits and columns currently on screen, which the state panel follows.
 */

export const ZOOM_MIN = 0.3
export const ZOOM_MAX = 2.5
/** Multiplicative step of the +/− buttons and keys. */
export const ZOOM_STEP = 1.25

export type DetailLevel = 'far' | 'middle' | 'close'

/** Below this zoom the circuit is a heatmap; at or above `CLOSE_FROM` the state is drawn inline. */
export const MIDDLE_FROM = 0.65
export const CLOSE_FROM = 1.5

export function detailLevel(zoom: number): DetailLevel {
  if (zoom < MIDDLE_FROM) return 'far'
  if (zoom < CLOSE_FROM) return 'middle'
  return 'close'
}

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom))
}

/** An inclusive range of indices. */
export interface Range {
  readonly first: number
  readonly last: number
}

interface ViewStore {
  readonly zoom: number
  /** Qubits on screen; `null` before the canvas has measured itself. */
  readonly visibleQubits: Range | null
  readonly visibleColumns: Range | null
  setZoom(zoom: number): void
  zoomBy(factor: number): void
  setVisible(qubits: Range, columns: Range): void
}

const sameRange = (a: Range | null, b: Range) => a?.first === b.first && a.last === b.last

export const useView = create<ViewStore>()((set, get) => ({
  zoom: 1,
  visibleQubits: null,
  visibleColumns: null,
  setZoom: (zoom) => set({ zoom: clampZoom(zoom) }),
  zoomBy: (factor) => set({ zoom: clampZoom(get().zoom * factor) }),
  setVisible: (qubits, columns) => {
    const state = get()
    if (sameRange(state.visibleQubits, qubits) && sameRange(state.visibleColumns, columns)) return
    set({ visibleQubits: qubits, visibleColumns: columns })
  },
}))

/** The visible qubits as a list, clamped to the register; all qubits when not measured yet. */
export function visibleQubitList(range: Range | null, numQubits: number): number[] {
  const first = Math.max(0, range?.first ?? 0)
  const last = Math.min(numQubits - 1, range?.last ?? numQubits - 1)
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, k) => first + k)
}
