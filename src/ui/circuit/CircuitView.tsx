import type { Circuit, Operation } from '../../core/circuit'
import { GATES } from '../../core/gates'
import { useMessages } from '../../state/settings'
import { describeOperation, qubitName } from './describe'

const ROW = 44
const COLUMN = 56
const LEFT = 44
const TOP = 26
const BOX = 30

const y = (q: number) => TOP + q * ROW
const x = (c: number) => LEFT + COLUMN / 2 + c * COLUMN

function Box({ cx, cy, label }: { cx: number; cy: number; label: string }) {
  return (
    <g>
      <rect
        x={cx - BOX / 2}
        y={cy - BOX / 2}
        width={BOX}
        height={BOX}
        rx={5}
        className="fill-panel stroke-accent"
        strokeWidth={1.5}
      />
      <text
        x={cx}
        y={cy}
        textAnchor="middle"
        dominantBaseline="central"
        className="fill-ink text-[13px] font-medium"
      >
        {label}
      </text>
    </g>
  )
}

function OperationGlyph({ op, column }: { op: Operation; column: number }) {
  const cx = x(column)
  const controls = op.kind === 'measure' ? [] : (op.controls ?? [])
  const targets = op.kind === 'swap' ? [...op.targets] : [op.target]
  const all = [...targets, ...controls]
  const top = Math.min(...all)
  const bottom = Math.max(...all)

  return (
    <g>
      {bottom > top && (
        <line
          x1={cx}
          x2={cx}
          y1={y(top)}
          y2={y(bottom)}
          className="stroke-accent"
          strokeWidth={1.5}
        />
      )}
      {controls.map((q) => (
        <circle key={`c${q}`} cx={cx} cy={y(q)} r={5} className="fill-accent" />
      ))}
      {op.kind === 'swap' &&
        op.targets.map((q) => (
          <path
            key={`s${q}`}
            d={`M${cx - 7} ${y(q) - 7}l14 14m0 -14l-14 14`}
            className="stroke-accent"
            strokeWidth={2}
          />
        ))}
      {op.kind === 'gate' && op.gate === 'X' && controls.length > 0 && (
        <g>
          <circle
            cx={cx}
            cy={y(op.target)}
            r={11}
            className="fill-panel stroke-accent"
            strokeWidth={1.5}
          />
          <path
            d={`M${cx - 11} ${y(op.target)}h22M${cx} ${y(op.target) - 11}v22`}
            className="stroke-accent"
            strokeWidth={1.5}
          />
        </g>
      )}
      {op.kind === 'gate' && !(op.gate === 'X' && controls.length > 0) && (
        <Box cx={cx} cy={y(op.target)} label={GATES[op.gate].symbol} />
      )}
      {op.kind === 'measure' && <Box cx={cx} cy={y(op.target)} label="M" />}
    </g>
  )
}

/**
 * Read-only drawing of a circuit: qubit 0 on top, time flowing to the right. A list of steps
 * follows for screen readers. The editor (M2) builds on this.
 */
export function CircuitView({ circuit }: { circuit: Circuit }) {
  const t = useMessages()
  const width = LEFT + Math.max(1, circuit.columns.length) * COLUMN + 16
  const height = TOP * 2 + (circuit.numQubits - 1) * ROW

  return (
    <figure className="m-0">
      <svg
        role="img"
        aria-label={t.circuit.label(circuit.numQubits, circuit.columns.length)}
        viewBox={`0 0 ${width} ${height}`}
        width={width}
        height={height}
        className="max-w-full"
      >
        {Array.from({ length: circuit.numQubits }, (_, q) => (
          <g key={q}>
            <text
              x={8}
              y={y(q)}
              dominantBaseline="central"
              className="fill-ink-muted font-mono text-[13px]"
            >
              {qubitName(q)}
            </text>
            <line
              x1={LEFT - 6}
              x2={width - 8}
              y1={y(q)}
              y2={y(q)}
              className="stroke-line"
              strokeWidth={2}
            />
          </g>
        ))}
        {circuit.columns.map((column, c) =>
          column.map((op, k) => <OperationGlyph key={`${c}-${k}`} op={op} column={c} />),
        )}
      </svg>
      <figcaption className="sr-only">
        <ol>
          {circuit.columns.map((column, c) => (
            <li key={c}>
              {t.circuit.step(c + 1)}: {column.map((op) => describeOperation(op, t)).join('; ')}
            </li>
          ))}
        </ol>
      </figcaption>
    </figure>
  )
}
