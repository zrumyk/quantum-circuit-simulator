import { useLayoutEffect, useRef, useState } from 'react'
import { useSettings } from '../../state/settings'
import { type Range, useView } from '../../state/view'
import type { RunSummary } from '../../worker/protocol'
import { BlochMini } from '../bloch/BlochMini'
import { blochAt } from '../bloch/projection'
import { type Geometry, TOP } from './geometry'

/** Items just outside the viewport that are still drawn, so scrolling does not show gaps. */
const MARGIN = 2

function culled(range: Range | null, count: number): [number, number] {
  if (!range) return [0, count - 1]
  return [Math.max(0, range.first - MARGIN), Math.min(count - 1, range.last + MARGIN)]
}

/**
 * The state drawn inside the circuit, by detail level: at the middle level a small P(1) bar after
 * each column, at the close level a Bloch sphere in the slot after each column. Only what is on
 * screen is drawn (level of detail and culling keep 20 qubits responsive). The far level's
 * heatmap is a canvas, see `Heatmap`.
 */
export function StateLayer({
  geometry: g,
  result,
  numQubits,
  columns,
  stale,
}: {
  geometry: Geometry
  result: RunSummary
  numQubits: number
  /** Columns of the circuit drawn; states exist for those the run covers. */
  columns: number
  stale: boolean
}) {
  const visibleQubits = useView((s) => s.visibleQubits)
  const visibleColumns = useView((s) => s.visibleColumns)
  if (g.level === 'far') return null
  const available = Math.min(columns, result.columns.length - 1)
  const [q0, q1] = culled(visibleQubits, numQubits)
  const [c0, c1] = culled(visibleColumns, available)
  const items = []
  for (let c = c0; c <= c1; c++) {
    const summary = result.columns[c + 1]
    if (!summary) continue
    for (let q = q0; q <= q1; q++) {
      if (g.level === 'middle') {
        const p = summary.qubitP1[q] ?? 0
        const height = g.row * 0.56
        const w = Math.max(2, 4 * g.zoom)
        const x = g.columnLeft(c) + g.gateWidth - w - 1.5 * g.zoom
        const bottom = g.wireY(q) + height / 2
        items.push(
          <g key={`${c}:${q}`}>
            <rect x={x} y={bottom - height} width={w} height={height} className="fill-line" />
            <rect
              x={x}
              y={bottom - p * height}
              width={w}
              height={p * height}
              className="fill-accent"
            />
          </g>,
        )
      } else {
        const [x, y, z] = blochAt(summary.bloch, q)
        const size = Math.max(16, Math.min(g.slot, g.row) - 6)
        items.push(
          <BlochMini
            key={`${c}:${q}`}
            x={x}
            y={y}
            z={z}
            size={size}
            left={g.slotX(c) - size / 2}
            top={g.wireY(q) - size / 2}
          />,
        )
      }
    }
  }
  return (
    <g aria-hidden="true" opacity={stale ? 0.5 : 1} data-level={g.level}>
      {items}
    </g>
  )
}

/** Reads a resolved theme colour from a hidden probe element (tokens use light-dark()). */
function useAccent(probe: React.RefObject<HTMLSpanElement | null>): string {
  const theme = useSettings((s) => s.theme)
  const [color, setColor] = useState('rgb(14, 116, 144)')
  useLayoutEffect(() => {
    const read = () => {
      if (probe.current) setColor(getComputedStyle(probe.current).color)
    }
    read()
    const media = window.matchMedia?.('(prefers-color-scheme: dark)')
    media?.addEventListener('change', read)
    return () => media?.removeEventListener('change', read)
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- re-read when the theme changes
  }, [probe, theme])
  return color
}

/**
 * The far level: P(1) of every qubit after every column as a heatmap on a canvas, one cell per
 * qubit and column. Cheap at any size, so the whole 20-qubit circuit stays responsive.
 */
export function Heatmap({
  geometry: g,
  result,
  numQubits,
  columns,
  width,
  height,
  stale,
}: {
  geometry: Geometry
  result: RunSummary | undefined
  numQubits: number
  columns: number
  width: number
  height: number
  stale: boolean
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const probe = useRef<HTMLSpanElement>(null)
  const accent = useAccent(probe)

  useLayoutEffect(() => {
    const element = canvas.current
    const context = element?.getContext?.('2d')
    if (!element || !context) return
    const ratio = window.devicePixelRatio || 1
    element.width = Math.round(width * ratio)
    element.height = Math.round(height * ratio)
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    context.clearRect(0, 0, width, height)
    if (!result) return
    context.fillStyle = accent
    const available = Math.min(columns, result.columns.length - 1)
    for (let c = 0; c < available; c++) {
      const summary = result.columns[c + 1]
      if (!summary) continue
      for (let q = 0; q < numQubits; q++) {
        const p = summary.qubitP1[q] ?? 0
        context.globalAlpha = 0.07 + 0.88 * p
        context.fillRect(
          g.columnLeft(c) + 0.5,
          TOP - g.row / 2 + q * g.row + 0.5,
          g.column - 1,
          g.row - 1,
        )
      }
    }
    context.globalAlpha = 1
  }, [g, result, numQubits, columns, width, height, accent])

  return (
    <>
      <span ref={probe} hidden className="text-accent" />
      <canvas
        ref={canvas}
        aria-hidden="true"
        data-testid="heatmap"
        className="absolute inset-0"
        style={{ width, height, opacity: stale ? 0.5 : 1 }}
      />
    </>
  )
}
