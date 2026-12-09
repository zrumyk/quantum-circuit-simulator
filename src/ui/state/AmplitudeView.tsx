import { useId } from 'react'
import { formatAngle } from '../../core/angle'
import { basisLabel } from '../../core/state-vector'
import type { AmplitudeData, AmplitudeEntry } from '../../state/amplitudes'
import { AMPLITUDE_VIEWS, useMessages, useSettings } from '../../state/settings'
import { formatComplex } from '../math/format'
import { phaseColor } from './phase-color'

/** Height of a bar at probability 1, in CSS pixels. */
const BAR_HEIGHT = 140
const CIRCLE = 44
const RADIUS = 18
const VISIBLE = 1e-6

function Circle({ entry, numQubits }: { entry: AmplitudeEntry; numQubits: number }) {
  const c = CIRCLE / 2
  const magnitude = Math.sqrt(entry.probability)
  const shown = entry.probability > VISIBLE
  // The complex plane: phase 0 points right, π/2 up.
  const dx = Math.cos(entry.phase) * RADIUS
  const dy = -Math.sin(entry.phase) * RADIUS
  return (
    <div className="flex w-12 flex-col items-center">
      <svg viewBox={`0 0 ${CIRCLE} ${CIRCLE}`} width={CIRCLE} height={CIRCLE} aria-hidden="true">
        <circle cx={c} cy={c} r={RADIUS} className="fill-none stroke-line" strokeWidth={1.5} />
        {shown && (
          <>
            <circle
              cx={c}
              cy={c}
              r={RADIUS * magnitude}
              style={{ fill: phaseColor(entry.phase) }}
              opacity={0.75}
              className="transition-[r] duration-200 motion-reduce:transition-none"
            />
            <line
              x1={c}
              y1={c}
              x2={c + dx}
              y2={c + dy}
              className="stroke-ink"
              strokeWidth={1.75}
              strokeLinecap="round"
            />
            <circle cx={c + dx} cy={c + dy} r={2} className="fill-ink" />
          </>
        )}
      </svg>
      <span className="font-mono text-[11px] text-ink-muted">
        |{basisLabel(entry.index, numQubits)}⟩
      </span>
    </div>
  )
}

function Bar({
  entry,
  numQubits,
  showValue,
  vertical,
  percent,
}: {
  entry: AmplitudeEntry
  numQubits: number
  showValue: boolean
  vertical: boolean
  percent: Intl.NumberFormat
}) {
  return (
    <div className="flex min-w-5 flex-1 flex-col items-center" style={{ maxWidth: 56 }}>
      <div className="relative flex w-full items-end" style={{ height: BAR_HEIGHT }}>
        {showValue && entry.probability > VISIBLE && (
          <span
            className="absolute inset-x-0 text-center text-[11px] text-ink-muted tabular-nums"
            style={{ bottom: entry.probability * BAR_HEIGHT + 2 }}
          >
            {percent.format(entry.probability)}
          </span>
        )}
        <div
          className="w-full rounded-t transition-[height] duration-200 motion-reduce:transition-none"
          style={{ height: entry.probability * BAR_HEIGHT, background: phaseColor(entry.phase) }}
        />
      </div>
      <span
        className={`mt-1 font-mono text-[11px] text-ink-muted ${vertical ? 'rotate-180 [writing-mode:vertical-rl]' : ''}`}
      >
        |{basisLabel(entry.index, numQubits)}⟩
      </span>
    </div>
  )
}

/** A ring of phase colours with the angles 0, π/2, π and 3π/2 marked. */
export function PhaseLegend() {
  const t = useMessages()
  const segments = 24
  const r = 14
  return (
    <figure className="m-0 flex items-center gap-2 text-[11px] text-ink-muted">
      <svg
        viewBox="-24 -24 48 48"
        width={48}
        height={48}
        role="img"
        aria-label={t.amplitudes.legend}
      >
        {Array.from({ length: segments }, (_, k) => {
          const a0 = (k / segments) * 2 * Math.PI
          const a1 = ((k + 1) / segments) * 2 * Math.PI
          return (
            <path
              key={k}
              d={`M${r * Math.cos(a0)} ${-r * Math.sin(a0)}A${r} ${r} 0 0 0 ${r * Math.cos(a1)} ${-r * Math.sin(a1)}`}
              style={{ stroke: phaseColor((a0 + a1) / 2) }}
              strokeWidth={5}
              fill="none"
            />
          )
        })}
        <text x={19} y={0} dominantBaseline="central" className="fill-ink-muted text-[7px]">
          0
        </text>
        <text x={0} y={-21} textAnchor="middle" className="fill-ink-muted text-[7px]">
          π/2
        </text>
        <text
          x={-19}
          y={0}
          textAnchor="end"
          dominantBaseline="central"
          className="fill-ink-muted text-[7px]"
        >
          π
        </text>
      </svg>
    </figure>
  )
}

/**
 * The state's amplitudes as circles (filled area = probability, arrow and colour = phase) or
 * bars (height = probability, colour = phase), with a toggle and a table for screen readers.
 */
export function AmplitudeView({ data }: { data: AmplitudeData }) {
  const t = useMessages()
  const language = useSettings((s) => s.language)
  const view = useSettings((s) => s.amplitudeView)
  const setView = useSettings((s) => s.setAmplitudeView)
  const name = useId()
  const percent = new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 1 })
  const { entries, numQubits } = data

  return (
    <figure className="m-0 flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <figcaption className="text-sm font-medium">{t.amplitudes.title}</figcaption>
        <fieldset className="flex rounded-md border border-line text-xs">
          <legend className="sr-only">{t.amplitudes.view}</legend>
          {AMPLITUDE_VIEWS.map((option) => (
            <label
              key={option}
              className={`cursor-pointer px-2 py-1 first:rounded-l-md last:rounded-r-md has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent ${
                view === option ? 'bg-accent text-accent-ink' : 'hover:bg-surface'
              }`}
            >
              <input
                type="radio"
                name={name}
                value={option}
                checked={view === option}
                onChange={() => setView(option)}
                className="sr-only"
              />
              {t.amplitudes[option]}
            </label>
          ))}
        </fieldset>
        <span className="text-xs text-ink-muted">
          {view === 'circles' ? t.amplitudes.circlesHint : t.amplitudes.barsHint}
        </span>
        <PhaseLegend />
      </div>
      {view === 'circles' ? (
        <div aria-hidden="true" className="flex flex-wrap gap-1">
          {entries.map((entry) => (
            <Circle key={entry.index} entry={entry} numQubits={numQubits} />
          ))}
        </div>
      ) : (
        <div aria-hidden="true" className="flex items-end gap-1 overflow-x-auto pt-5 pb-1">
          {entries.map((entry) => (
            <Bar
              key={entry.index}
              entry={entry}
              numQubits={numQubits}
              showValue={entries.length <= 16}
              vertical={numQubits > 3 || entries.length > 12}
              percent={percent}
            />
          ))}
        </div>
      )}
      {data.hidden > 0 && (
        <p className="text-xs text-ink-muted">{t.amplitudes.more(data.hidden)}</p>
      )}
      {data.truncated && <p className="text-xs text-ink-muted">{t.amplitudes.truncated}</p>}
      <table className="sr-only">
        <caption>{t.amplitudes.title}</caption>
        <thead>
          <tr>
            <th scope="col">{t.amplitudes.state}</th>
            <th scope="col">{t.amplitudes.amplitude}</th>
            <th scope="col">{t.state.probability}</th>
            <th scope="col">{t.amplitudes.phase}</th>
          </tr>
        </thead>
        <tbody>
          {entries
            .filter((entry) => entry.probability > VISIBLE)
            .map((entry) => (
              <tr key={entry.index}>
                <th scope="row">|{basisLabel(entry.index, numQubits)}⟩</th>
                <td>{formatComplex(entry.re, entry.im)}</td>
                <td>{percent.format(entry.probability)}</td>
                <td>{formatAngle(entry.phase)}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </figure>
  )
}
