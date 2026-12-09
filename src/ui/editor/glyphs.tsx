import { formatAngle } from '../../core/angle'
import type { Operation } from '../../core/circuit'
import { GATES } from '../../core/gates'
import { span } from '../../state/circuit-edit'
import { COMPACT, FULL, gateGroup, GROUP_STROKE, type GlyphSize } from './glyph-style'

function Box({
  cx,
  cy,
  size,
  stroke,
  label,
  sub,
}: {
  cx: number
  cy: number
  size: GlyphSize
  stroke: string
  label: string
  sub?: string | undefined
}) {
  const width = sub ? size.box + 8 : size.box
  return (
    <g>
      <rect
        x={cx - width / 2}
        y={cy - size.box / 2}
        width={width}
        height={size.box}
        rx={5}
        className={`fill-panel ${stroke}`}
        strokeWidth={1.5}
      />
      <text
        x={cx}
        y={sub ? cy - size.font * 0.45 : cy}
        textAnchor="middle"
        dominantBaseline="central"
        className="fill-ink font-medium"
        style={{ fontSize: size.font }}
      >
        {label}
      </text>
      {sub && (
        <text
          x={cx}
          y={cy + size.font * 0.6}
          textAnchor="middle"
          dominantBaseline="central"
          className="fill-ink-muted"
          style={{ fontSize: size.font * 0.75 }}
        >
          {sub}
        </text>
      )}
    </g>
  )
}

function Meter({
  cx,
  cy,
  size,
  stroke,
}: {
  cx: number
  cy: number
  size: GlyphSize
  stroke: string
}) {
  const r = size.box * 0.3
  return (
    <g>
      <rect
        x={cx - size.box / 2}
        y={cy - size.box / 2}
        width={size.box}
        height={size.box}
        rx={5}
        className={`fill-panel ${stroke}`}
        strokeWidth={1.5}
      />
      <path
        d={`M${cx - r} ${cy + r * 0.45}a${r} ${r} 0 0 1 ${2 * r} 0`}
        fill="none"
        className="stroke-ink"
        strokeWidth={1.4}
      />
      <path
        d={`M${cx} ${cy + r * 0.45}l${r * 0.7} ${-r * 0.95}`}
        className="stroke-ink"
        strokeWidth={1.4}
      />
    </g>
  )
}

/**
 * Drawing of one operation at column centre `cx`, with wire `q` at height `y(q)`. Used both on
 * the circuit and, compact, in the palette and the drag preview.
 */
export function OperationShape({
  op,
  cx,
  y,
  size = FULL,
}: {
  op: Operation
  cx: number
  y: (qubit: number) => number
  size?: GlyphSize
}) {
  const stroke = GROUP_STROKE[gateGroup(op)]
  const controls = op.kind === 'measure' ? [] : (op.controls ?? [])
  const [top, bottom] = span(op)
  const isTargetDot = op.kind === 'gate' && op.gate === 'Z' && controls.length > 0
  const isPlus = op.kind === 'gate' && op.gate === 'X' && controls.length > 0

  return (
    <g>
      {bottom > top && (
        <line
          x1={cx}
          x2={cx}
          y1={y(top)}
          y2={y(bottom)}
          className="stroke-gate-basic"
          strokeWidth={1.5}
        />
      )}
      {controls.map((q) => (
        <circle key={`c${q}`} cx={cx} cy={y(q)} r={size.dot} className="fill-gate-basic" />
      ))}
      {op.kind === 'swap' &&
        op.targets.map((q) => (
          <path
            key={`s${q}`}
            d={`M${cx - size.cross} ${y(q) - size.cross}l${2 * size.cross} ${2 * size.cross}m0 ${-2 * size.cross}l${-2 * size.cross} ${2 * size.cross}`}
            className="stroke-gate-basic"
            strokeWidth={2}
          />
        ))}
      {isPlus && (
        <g>
          <circle
            cx={cx}
            cy={y(op.target)}
            r={size.plus}
            className="fill-panel stroke-gate-basic"
            strokeWidth={1.5}
          />
          <path
            d={`M${cx - size.plus} ${y(op.target)}h${2 * size.plus}M${cx} ${y(op.target) - size.plus}v${2 * size.plus}`}
            className="stroke-gate-basic"
            strokeWidth={1.5}
          />
        </g>
      )}
      {isTargetDot && <circle cx={cx} cy={y(op.target)} r={size.dot} className="fill-gate-basic" />}
      {op.kind === 'gate' && !isPlus && !isTargetDot && (
        <Box
          cx={cx}
          cy={y(op.target)}
          size={size}
          stroke={stroke}
          label={GATES[op.gate].symbol}
          sub={op.params?.length === 1 ? formatAngle(op.params[0] ?? 0) : undefined}
        />
      )}
      {op.kind === 'measure' && <Meter cx={cx} cy={y(op.target)} size={size} stroke={stroke} />}
    </g>
  )
}

/** A compact, self-contained picture of an operation (palette buttons, drag preview). */
export function OperationIcon({
  op,
  className,
}: {
  op: Operation | 'control'
  className?: string
}) {
  const height = op === 'control' ? 1 : span(op)[1] - span(op)[0] + 1
  const rows = Math.max(1, height)
  const viewHeight = 32 + (rows - 1) * 22
  const top = op === 'control' ? 0 : span(op)[0]
  const y = (q: number) => 16 + (q - top) * 22
  return (
    <svg
      viewBox={`0 0 40 ${viewHeight}`}
      width={40}
      height={viewHeight}
      aria-hidden="true"
      className={className}
    >
      {op === 'control' ? (
        <g>
          <line x1={20} x2={20} y1={16} y2={30} className="stroke-gate-basic" strokeWidth={1.5} />
          <circle cx={20} cy={16} r={COMPACT.dot + 1} className="fill-gate-basic" />
        </g>
      ) : (
        <OperationShape op={op} cx={20} y={y} size={COMPACT} />
      )}
    </svg>
  )
}
