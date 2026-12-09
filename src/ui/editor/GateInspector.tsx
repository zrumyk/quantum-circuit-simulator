import { useId, useState } from 'react'
import { formatAngle, parseAngle } from '../../core/angle'
import { GATES } from '../../core/gates'
import {
  operationAt,
  type OperationRef,
  removeControl,
  removeOperation,
  setParams,
} from '../../state/circuit-edit'
import { useEditor } from '../../state/editor'
import { useMessages } from '../../state/settings'
import { describeOperation, qubitName } from '../circuit/describe'

const PRESETS = [Math.PI / 4, Math.PI / 2, Math.PI, -Math.PI / 2] as const

/** Moves focus back to the selected cell of the circuit grid. */
function focusCursorCell() {
  const { column, qubit } = useEditor.getState().cursor
  document.querySelector<HTMLElement>(`[data-cell="${column}:${qubit}"]`)?.focus()
}

/**
 * One angle: free text (π/2, 3pi/4, 0.5, 90°) committed on Enter or blur, plus quick values.
 * Escape restores the current value and returns to the circuit.
 */
function AngleField({
  label,
  value,
  first,
  onCommit,
}: {
  label: string
  value: number
  first: boolean
  onCommit: (value: number) => void
}) {
  const t = useMessages()
  const id = useId()
  const [draft, setDraft] = useState(() => formatAngle(value))
  const parsed = parseAngle(draft)
  const invalid = parsed === null

  const commit = () => {
    if (parsed !== null && parsed !== value) onCommit(parsed)
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <label htmlFor={id} className="w-4 font-mono text-sm">
        {label}
      </label>
      <input
        id={id}
        data-param-input={first ? '' : undefined}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') commit()
          if (event.key === 'Escape') {
            setDraft(formatAngle(value))
            focusCursorCell()
          }
        }}
        aria-invalid={invalid}
        aria-describedby={`${id}-help`}
        spellCheck={false}
        autoComplete="off"
        className="w-28 rounded-md border border-line bg-surface px-2 py-1 font-mono text-sm focus-visible:outline-2 focus-visible:outline-accent aria-invalid:border-danger"
      />
      <fieldset className="flex gap-1">
        <legend className="sr-only">{t.editor.inspector.presets(label)}</legend>
        {PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => onCommit(preset)}
            aria-pressed={Math.abs(preset - value) < 1e-12}
            className="rounded border border-line px-1.5 py-0.5 font-mono text-xs hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent aria-pressed:border-accent aria-pressed:bg-accent/10"
          >
            {formatAngle(preset)}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onCommit(-value)}
          disabled={value === 0}
          className="rounded border border-line px-1.5 py-0.5 text-xs hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-40"
        >
          {t.editor.inspector.negate}
        </button>
      </fieldset>
      <span
        id={`${id}-help`}
        className={`w-full text-xs ${invalid ? 'text-danger' : 'text-ink-muted'}`}
      >
        {invalid ? t.editor.inspector.invalidAngle : t.editor.inspector.angleHelp}
      </span>
    </div>
  )
}

/** The operation at the cursor: what it is, its angles, and buttons to remove it or a control. */
export function GateInspector() {
  const t = useMessages()
  const circuit = useEditor((s) => s.circuit)
  const cursor = useEditor((s) => s.cursor)
  const edit = useEditor((s) => s.edit)

  const column = circuit.columns[cursor.column]
  const index = column ? operationAt(column, cursor.qubit) : -1
  const op = index === -1 ? undefined : column?.[index]
  const ref: OperationRef = { column: cursor.column, index }

  if (!op) {
    return (
      <p className="text-sm text-ink-muted">
        {t.editor.inspector.emptyCell(
          t.editor.position(qubitName(cursor.qubit), cursor.column + 1),
        )}{' '}
        {t.editor.inspector.none}
      </p>
    )
  }

  const params = op.kind === 'gate' ? (op.params ?? []) : []
  const names = op.kind === 'gate' ? GATES[op.gate].params : []
  const isControl = op.kind !== 'measure' && (op.controls ?? []).includes(cursor.qubit)

  return (
    <section aria-label={t.editor.inspector.label} className="flex flex-col gap-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{describeOperation(op, t)}</span>
        {isControl && (
          <button
            type="button"
            onClick={() => edit((c) => removeControl(c, ref, cursor.qubit))}
            className="rounded border border-line px-2 py-0.5 text-xs hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent"
          >
            {t.editor.inspector.removeControl(qubitName(cursor.qubit))}
          </button>
        )}
        <button
          type="button"
          onClick={() => edit((c) => removeOperation(c, ref))}
          className="rounded border border-line px-2 py-0.5 text-xs hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent"
        >
          {t.editor.inspector.removeGate}
        </button>
      </div>
      {params.map((value, k) => {
        const name = names[k] ?? 'theta'
        const label =
          t.editor.inspector.params[name as keyof typeof t.editor.inspector.params] ?? name
        return (
          <AngleField
            // A new value from outside (undo, presets) resets the draft text.
            key={`${cursor.column}:${index}:${k}:${value}`}
            label={label}
            value={value}
            first={k === 0}
            onCommit={(next) =>
              edit((c) =>
                setParams(
                  c,
                  ref,
                  params.map((p, j) => (j === k ? next : p)),
                ),
              )
            }
          />
        )
      })}
    </section>
  )
}
