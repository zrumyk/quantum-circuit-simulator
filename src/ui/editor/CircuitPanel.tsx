import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { useEditor } from '../../state/editor'
import type { SimulationStatus } from '../../state/use-simulation'
import type { SubsetSummary } from '../../worker/protocol'
import { clampZoom, useView } from '../../state/view'
import { CircuitEditor } from './CircuitEditor'
import { EditorToolbar } from './EditorToolbar'
import { fitZoom, geometry, LEFT, TOP, visibleColumns, visibleRange } from './geometry'
import { GateInspector } from './GateInspector'
import { KeyboardHelp } from './KeyboardHelp'
import { ZoomControls } from './ZoomControls'

/** How fast the wheel (or a pinch, which browsers report as Ctrl + wheel) zooms. */
const WHEEL_ZOOM = 0.0025

/**
 * Tracks which qubits and columns are on screen, zooms with Ctrl + wheel or a pinch around the
 * pointer. Returns the viewport's ref and a function that fits the circuit into it.
 */
function useCanvasViewport() {
  const viewport = useRef<HTMLDivElement>(null)
  const zoom = useView((s) => s.zoom)
  const numQubits = useEditor((s) => s.circuit.numQubits)
  const columns = useEditor((s) => visibleColumns(s.circuit))
  /** A point of the drawing (in zoom-1 units) to keep under the pointer after a zoom. */
  const anchor = useRef<{ x: number; y: number; px: number; py: number } | null>(null)

  const measure = useCallback(() => {
    const element = viewport.current
    if (!element) return
    if (element.clientHeight === 0 || element.clientWidth === 0) {
      // Not laid out (hidden, or a test without layout): treat everything as visible.
      useView
        .getState()
        .setVisible({ first: 0, last: numQubits - 1 }, { first: 0, last: columns - 1 })
      return
    }
    const g = geometry(useView.getState().zoom)
    const qubits = visibleRange(
      element.scrollTop,
      element.clientHeight,
      TOP - g.row / 2,
      g.row,
      numQubits,
    )
    const cols = visibleRange(element.scrollLeft, element.clientWidth, LEFT, g.column, columns)
    useView.getState().setVisible(qubits, cols)
  }, [viewport, numQubits, columns])

  // Keep the anchored point under the pointer, then measure what is visible.
  useLayoutEffect(() => {
    const element = viewport.current
    const point = anchor.current
    if (element && point) {
      const g = geometry(zoom)
      element.scrollLeft = LEFT + point.x * g.column - point.px
      element.scrollTop = TOP + point.y * g.row - point.py
      anchor.current = null
    }
    measure()
  }, [zoom, measure, viewport])

  useEffect(() => {
    const element = viewport.current
    if (!element) return undefined
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    element.addEventListener('scroll', measure, { passive: true })
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return
      event.preventDefault()
      const view = useView.getState()
      const g = geometry(view.zoom)
      const rect = element.getBoundingClientRect()
      const px = event.clientX - rect.left
      const py = event.clientY - rect.top
      anchor.current = {
        x: (element.scrollLeft + px - LEFT) / g.column,
        y: (element.scrollTop + py - TOP) / g.row,
        px,
        py,
      }
      view.setZoom(view.zoom * Math.exp(-event.deltaY * WHEEL_ZOOM))
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      observer.disconnect()
      element.removeEventListener('scroll', measure)
      element.removeEventListener('wheel', onWheel)
    }
  }, [viewport, measure])

  const fit = useCallback(() => {
    const element = viewport.current
    if (!element) return
    const circuit = useEditor.getState().circuit
    useView
      .getState()
      .setZoom(
        fitZoom(
          element.clientWidth,
          element.clientHeight,
          Math.max(1, circuit.columns.length + 1),
          circuit.numQubits,
          clampZoom,
        ),
      )
  }, [viewport])
  return { viewport, fit }
}

/** The circuit section: tools, the selected gate, the zoomable circuit and the shortcuts. */
export function CircuitPanel({
  status,
  subset,
}: {
  status?: SimulationStatus
  subset?: SubsetSummary | null
}) {
  const { viewport, fit } = useCanvasViewport()
  const result =
    status?.status === 'done'
      ? status.result
      : status?.status === 'running'
        ? status.previous
        : undefined

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <EditorToolbar />
        <ZoomControls onFit={fit} />
      </div>
      <GateInspector />
      <div
        ref={viewport}
        className="min-h-44 flex-1 overflow-auto pb-2"
        data-testid="circuit-viewport"
      >
        <CircuitEditor
          result={result}
          stale={status?.status === 'running'}
          subset={subset ?? null}
        />
      </div>
      <KeyboardHelp />
    </div>
  )
}
