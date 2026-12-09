import { useDraggable, useDroppable } from '@dnd-kit/core'
import { type KeyboardEvent, useId, useMemo, useRef, useState } from 'react'
import { type Circuit, type Operation, operationQubits } from '../../core/circuit'
import type { Messages } from '../../i18n/messages'
import { operationAt, operationCovering, span } from '../../state/circuit-edit'
import { type Cell, useEditor } from '../../state/editor'
import { keyCommand } from '../../state/keyboard'
import { currentStep, usePlayer } from '../../state/player'
import type { DragSource } from '../../state/palette'
import { useMessages } from '../../state/settings'
import { describeOperation, qubitName } from '../circuit/describe'
import { type DragData, type DropData, useDragState } from './drag-state'
import { useView } from '../../state/view'
import type { RunSummary, SubsetSummary } from '../../worker/protocol'
import { EntanglementLinks } from './EntanglementLinks'
import { FULL, type GlyphSize } from './glyph-style'
import { type Geometry, geometry, LEFT, TOP, visibleColumns } from './geometry'
import { OperationShape } from './glyphs'
import { Heatmap, StateLayer } from './StateLayer'

function scaledGlyph(scale: number): GlyphSize {
  return {
    box: FULL.box * scale,
    dot: FULL.dot * scale,
    plus: FULL.plus * scale,
    cross: FULL.cross * scale,
    font: FULL.font * scale,
  }
}

/** Show every k-th label when labels would otherwise overlap. */
const labelEvery = (spacing: number, minimum: number) => Math.max(1, Math.ceil(minimum / spacing))

/** The draggable part of the circuit on a cell, if any: a gate, a control dot, a swap end. */
function partAt(circuit: Circuit, cell: Cell): DragSource | null {
  const column = circuit.columns[cell.column]
  if (!column) return null
  const index = operationAt(column, cell.qubit)
  if (index === -1) return null
  return { type: 'operation', ref: { column: cell.column, index }, qubit: cell.qubit }
}

function cellDescription(circuit: Circuit, cell: Cell, t: Messages) {
  const column = circuit.columns[cell.column] ?? []
  const touching = operationAt(column, cell.qubit)
  const covering = operationCovering(column, cell.qubit)
  const op: Operation | undefined = column[touching === -1 ? covering : touching]
  const content = !op
    ? t.editor.empty
    : touching === -1
      ? t.editor.crossedBy(describeOperation(op, t))
      : describeOperation(op, t)
  return t.editor.cell(qubitName(cell.qubit), cell.column + 1, content)
}

interface GridCellProps {
  readonly cell: Cell
  readonly label: string
  readonly part: DragSource | null
  readonly isCursor: boolean
  readonly invalid: boolean
  readonly onSelect: (cell: Cell) => void
  readonly width: number
  readonly height: number
}

function GridCell({
  cell,
  label,
  part,
  isCursor,
  invalid,
  onSelect,
  width,
  height,
}: GridCellProps) {
  const id = `${cell.column}:${cell.qubit}`
  const drop = useDroppable({
    id: `cell:${id}`,
    data: { target: { type: 'cell', cell } } satisfies DropData,
  })
  const drag = useDraggable({
    id: `part:${id}`,
    disabled: part === null,
    ...(part ? { data: { source: part } satisfies DragData } : {}),
  })
  const setRef = (node: HTMLElement | null) => {
    drop.setNodeRef(node)
    drag.setNodeRef(node)
  }
  // dnd-kit's attributes describe a button; the cell keeps its grid semantics and focus order.
  const describedBy = drag.attributes['aria-describedby']

  return (
    <td
      ref={setRef}
      // Explicit: not every accessibility engine maps td to gridcell inside a role="grid" table.
      // oxlint-disable-next-line jsx-a11y/no-redundant-roles
      role="gridcell"
      aria-label={label}
      aria-selected={isCursor}
      aria-describedby={part ? describedBy : undefined}
      {...(part ? drag.listeners : {})}
      tabIndex={isCursor ? 0 : -1}
      data-cell={id}
      onClick={() => onSelect(cell)}
      className={`p-0 outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset ${
        part ? 'cursor-grab touch-none' : ''
      } ${drop.isOver ? (invalid ? 'ring-2 ring-danger ring-inset' : 'bg-accent/10') : ''} ${
        isCursor ? 'ring-1 ring-accent/60 ring-inset' : ''
      }`}
      style={{ width, minWidth: width, maxWidth: width, height }}
    />
  )
}

/** At the far level, a gate is only a tick on its qubits, over the heatmap. */
function FarMark({ op, x, g }: { op: Operation; x: number; g: Geometry }) {
  const [top, bottom] = span(op)
  const r = Math.max(1.5, Math.min(g.gateWidth, g.row) * 0.18)
  return (
    <g className="text-ink-muted">
      {bottom > top && (
        <line
          x1={x}
          x2={x}
          y1={g.wireY(top)}
          y2={g.wireY(bottom)}
          stroke="currentColor"
          strokeWidth={1}
          opacity={0.6}
        />
      )}
      {operationQubits(op).map((q) => (
        <circle key={q} cx={x} cy={g.wireY(q)} r={r} fill="currentColor" opacity={0.8} />
      ))}
    </g>
  )
}

/**
 * The editable circuit: an SVG drawing with an accessible grid of cells on top. Each cell is a
 * drop target, and cells holding part of an operation can be dragged. While dragging, the
 * drawing shows the circuit as it would be after the drop.
 */
export function CircuitEditor({
  result,
  stale = false,
  subset = null,
}: {
  /** Correlations of the visible qubits at the step shown, for entanglement links. */
  subset?: SubsetSummary | null
  /** The latest run, for the state drawn inside the circuit; may belong to an older circuit. */
  result?: RunSummary | undefined
  stale?: boolean
}) {
  const t = useMessages()
  const circuit = useEditor((s) => s.circuit)
  const cursor = useEditor((s) => s.cursor)
  const setCursor = useEditor((s) => s.setCursor)
  const edit = useEditor((s) => s.edit)
  const drag = useDragState()
  // The player's step: its column is highlighted and a marker shows where the state is shown.
  const step = usePlayer((s) => currentStep(s, circuit.columns.length + 1))
  const [message, setMessage] = useState('')
  const instructionsId = useId()
  const gridRef = useRef<HTMLTableElement>(null)
  const zoom = useView((s) => s.zoom)
  const g: Geometry = useMemo(() => geometry(zoom), [zoom])
  const glyph = useMemo(() => scaledGlyph(g.glyphScale), [g])

  const shown = drag?.target ? (drag.preview ?? circuit) : circuit
  const invalidDrop = drag?.target?.type === 'cell' && drag.preview === null
  const columns = visibleColumns(circuit, drag?.preview)
  const width = LEFT + columns * g.column + 8
  const height = TOP + (circuit.numQubits - 1) * g.row + g.row / 2 + 8
  const stepEvery = labelEvery(g.column, 22)
  const qubitEvery = labelEvery(g.row, 13)
  const labelFont = Math.min(13, Math.max(9, g.row * 0.6))
  // The state is drawn only for a run of this register.
  const run = result && result.numQubits === circuit.numQubits ? result : undefined

  const selectedColumn = drag ? undefined : circuit.columns[cursor.column]
  const selectedIndex = selectedColumn ? operationAt(selectedColumn, cursor.qubit) : -1
  const selected = selectedIndex === -1 ? undefined : selectedColumn?.[selectedIndex]

  const select = (cell: Cell) => {
    setCursor(cell)
    // The store keeps the cursor within the circuit, so focus the cell it actually chose.
    const chosen = useEditor.getState().cursor
    gridRef.current
      ?.querySelector<HTMLElement>(`[data-cell="${chosen.column}:${chosen.qubit}"]`)
      ?.focus()
  }

  const announce = (text: string) => setMessage(text)

  const onKeyDown = (event: KeyboardEvent) => {
    const command = keyCommand(circuit, cursor, event)
    if (command.type === 'none') return
    event.preventDefault()
    if (command.type === 'cursor') {
      select(command.cursor)
      return
    }
    if (command.type === 'edit-params') {
      document.querySelector<HTMLElement>('[data-param-input]')?.focus()
      return
    }
    const position = t.editor.position(qubitName(command.cursor.qubit), command.cursor.column + 1)
    const before =
      circuit.columns[cursor.column]?.[
        operationAt(circuit.columns[cursor.column] ?? [], cursor.qubit)
      ]
    if (!command.circuit) {
      announce(t.editor.announce.notPossible)
      return
    }
    edit(() => command.circuit)
    select(command.cursor)
    switch (command.action) {
      case 'insert':
        announce(t.editor.announce.placed(command.item ? t.gates[command.item].name : '', position))
        break
      case 'remove':
        announce(t.editor.announce.removed(before ? describeOperation(before, t) : ''))
        break
      case 'move':
        announce(t.editor.announce.moved(before ? describeOperation(before, t) : '', position))
        break
      case 'column':
        announce(cellDescription(command.circuit, command.cursor, t))
        break
    }
  }

  return (
    <div className="relative" style={{ width, height }} data-level={g.level}>
      {g.level === 'far' && (
        <Heatmap
          geometry={g}
          result={run}
          numQubits={circuit.numQubits}
          columns={shown.columns.length}
          width={width}
          height={height}
          stale={stale}
        />
      )}
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${width} ${height}`}
        width={width}
        height={height}
        className="absolute inset-0"
      >
        {Array.from({ length: columns }, (_, c) =>
          c % stepEvery === 0 ? (
            <text
              key={c}
              x={g.columnX(c)}
              y={12}
              textAnchor="middle"
              className="fill-ink-muted text-[11px] tabular-nums"
            >
              {c + 1}
            </text>
          ) : null,
        )}
        {step > 0 && (
          <rect
            x={g.columnLeft(step - 1)}
            y={TOP - g.row / 2}
            width={g.column}
            height={circuit.numQubits * g.row}
            className="fill-accent/5"
          />
        )}
        {Array.from({ length: circuit.numQubits }, (_, q) => (
          <g key={q}>
            {q % qubitEvery === 0 && (
              <text
                x={8}
                y={g.wireY(q)}
                dominantBaseline="central"
                className="fill-ink-muted font-mono"
                style={{ fontSize: labelFont }}
              >
                {qubitName(q)}
              </text>
            )}
            {g.row >= 22 && (
              <text
                x={LEFT - 10}
                y={g.wireY(q)}
                textAnchor="end"
                dominantBaseline="central"
                className="fill-ink-muted font-mono text-[12px]"
              >
                |0⟩
              </text>
            )}
            {g.level !== 'far' && (
              <line
                x1={LEFT - 4}
                x2={width - 8}
                y1={g.wireY(q)}
                y2={g.wireY(q)}
                className="stroke-line"
                strokeWidth={2}
              />
            )}
          </g>
        ))}
        {run && (
          <StateLayer
            geometry={g}
            result={run}
            numQubits={circuit.numQubits}
            columns={shown.columns.length}
            stale={stale}
          />
        )}
        {run && subset && <EntanglementLinks geometry={g} step={step} subset={subset} />}
        {selected && (
          <rect
            x={g.columnX(cursor.column) - g.gateWidth / 2 + 3}
            y={g.wireY(span(selected)[0]) - g.row / 2 + 3}
            width={g.gateWidth - 6}
            height={(span(selected)[1] - span(selected)[0] + 1) * g.row - 6}
            rx={8}
            className="fill-accent/10"
          />
        )}
        {g.level === 'far'
          ? shown.columns.map((column, c) =>
              column.map((op, k) => (
                // oxlint-disable-next-line react/no-array-index-key -- positions are the identity
                <FarMark key={`${c}-${k}`} op={op} x={g.columnX(c)} g={g} />
              )),
            )
          : shown.columns.map((column, c) =>
              column.map((op, k) => (
                <OperationShape
                  // oxlint-disable-next-line react/no-array-index-key -- positions are the identity
                  key={`${c}-${k}`}
                  op={op}
                  cx={g.columnX(c)}
                  y={g.wireY}
                  size={glyph}
                />
              )),
            )}
        <line
          x1={step === 0 ? LEFT : g.columnLeft(step - 1) + g.column}
          x2={step === 0 ? LEFT : g.columnLeft(step - 1) + g.column}
          y1={TOP - g.row / 2}
          y2={TOP + (circuit.numQubits - 1) * g.row + g.row / 2}
          className="stroke-accent"
          strokeWidth={2}
          strokeDasharray="4 3"
        />
      </svg>
      <table
        ref={gridRef}
        // An editable table is exactly what the ARIA grid pattern describes.
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role
        role="grid"
        aria-label={t.editor.grid}
        aria-describedby={instructionsId}
        onKeyDown={onKeyDown}
        className="absolute border-collapse"
        style={{ left: LEFT, top: TOP - g.row / 2 }}
      >
        <tbody>
          {Array.from({ length: circuit.numQubits }, (_row, q) => (
            <tr key={q}>
              {Array.from({ length: columns }, (_cell, c) => (
                <GridCell
                  key={c}
                  cell={{ column: c, qubit: q }}
                  label={cellDescription(circuit, { column: c, qubit: q }, t)}
                  part={partAt(circuit, { column: c, qubit: q })}
                  isCursor={cursor.column === c && cursor.qubit === q}
                  invalid={invalidDrop}
                  onSelect={select}
                  width={g.column}
                  height={g.row}
                />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p id={instructionsId} className="sr-only">
        {t.editor.instructions}
      </p>
      <p aria-live="polite" className="sr-only">
        {message}
      </p>
    </div>
  )
}
