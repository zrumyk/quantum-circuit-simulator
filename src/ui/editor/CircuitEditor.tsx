import { useDraggable, useDroppable } from '@dnd-kit/core'
import { type KeyboardEvent, useId, useRef, useState } from 'react'
import type { Circuit, Operation } from '../../core/circuit'
import type { Messages } from '../../i18n/messages'
import { operationAt, operationCovering, span } from '../../state/circuit-edit'
import { type Cell, useEditor } from '../../state/editor'
import { keyCommand } from '../../state/keyboard'
import { currentStep, usePlayer } from '../../state/player'
import type { DragSource } from '../../state/palette'
import { useMessages } from '../../state/settings'
import { describeOperation, qubitName } from '../circuit/describe'
import { type DragData, type DropData, useDragState } from './drag-state'
import { COLUMN, columnX, LEFT, ROW, TOP, visibleColumns, wireY } from './geometry'
import { OperationShape } from './glyphs'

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
}

function GridCell({ cell, label, part, isCursor, invalid, onSelect }: GridCellProps) {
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
      style={{ width: COLUMN, minWidth: COLUMN, height: ROW }}
    />
  )
}

/**
 * The editable circuit: an SVG drawing with an accessible grid of cells on top. Each cell is a
 * drop target, and cells holding part of an operation can be dragged. While dragging, the
 * drawing shows the circuit as it would be after the drop.
 */
export function CircuitEditor() {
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

  const shown = drag?.target ? (drag.preview ?? circuit) : circuit
  const invalidDrop = drag?.target?.type === 'cell' && drag.preview === null
  const columns = visibleColumns(circuit, drag?.preview)
  const width = LEFT + columns * COLUMN + 8
  const height = TOP + (circuit.numQubits - 1) * ROW + ROW / 2 + 8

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
    <div className="relative" style={{ width, height }}>
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${width} ${height}`}
        width={width}
        height={height}
        className="absolute inset-0"
      >
        {Array.from({ length: columns }, (_, c) => (
          <text
            key={c}
            x={columnX(c)}
            y={12}
            textAnchor="middle"
            className="fill-ink-muted text-[11px] tabular-nums"
          >
            {c + 1}
          </text>
        ))}
        {step > 0 && (
          <rect
            x={columnX(step - 1) - COLUMN / 2}
            y={TOP - ROW / 2}
            width={COLUMN}
            height={circuit.numQubits * ROW}
            className="fill-accent/5"
          />
        )}
        <line
          x1={step === 0 ? LEFT : columnX(step - 1) + COLUMN / 2}
          x2={step === 0 ? LEFT : columnX(step - 1) + COLUMN / 2}
          y1={TOP - ROW / 2}
          y2={TOP + (circuit.numQubits - 1) * ROW + ROW / 2}
          className="stroke-accent"
          strokeWidth={2}
          strokeDasharray="4 3"
        />
        {selected && (
          <rect
            x={columnX(cursor.column) - COLUMN / 2 + 3}
            y={wireY(span(selected)[0]) - ROW / 2 + 3}
            width={COLUMN - 6}
            height={(span(selected)[1] - span(selected)[0] + 1) * ROW - 6}
            rx={8}
            className="fill-accent/10"
          />
        )}
        {Array.from({ length: circuit.numQubits }, (_, q) => (
          <g key={q}>
            <text
              x={8}
              y={wireY(q)}
              dominantBaseline="central"
              className="fill-ink-muted font-mono text-[13px]"
            >
              {qubitName(q)}
            </text>
            <text
              x={LEFT - 10}
              y={wireY(q)}
              textAnchor="end"
              dominantBaseline="central"
              className="fill-ink-muted font-mono text-[12px]"
            >
              |0⟩
            </text>
            <line
              x1={LEFT - 4}
              x2={width - 8}
              y1={wireY(q)}
              y2={wireY(q)}
              className="stroke-line"
              strokeWidth={2}
            />
          </g>
        ))}
        {shown.columns.map((column, c) =>
          column.map((op, k) => (
            // oxlint-disable-next-line react/no-array-index-key -- positions are the identity
            <OperationShape key={`${c}-${k}`} op={op} cx={columnX(c)} y={wireY} />
          )),
        )}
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
        style={{ left: LEFT, top: TOP - ROW / 2 }}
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
