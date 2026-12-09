import { useMessages, useSettings } from '../../state/settings'
import type { ColumnSummary } from '../../worker/protocol'
import { CHART_HEIGHT, histogramBars } from './histogram-bars'

/**
 * Probability of each basis state at the current step as vertical bars on a 0–100 % scale,
 * with the same numbers in a table for screen readers.
 */
export function Histogram({ summary, numQubits }: { summary: ColumnSummary; numQubits: number }) {
  const t = useMessages()
  const language = useSettings((s) => s.language)
  const percent = new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 1 })
  const { bars, total } = histogramBars(summary, numQubits)
  const showValues = bars.length <= 16
  const vertical = numQubits > 3 || bars.length > 12

  return (
    <figure className="m-0 flex flex-col gap-2">
      <figcaption className="text-sm font-medium">{t.state.probabilities}</figcaption>
      <div aria-hidden="true" className="relative flex items-end gap-1 overflow-x-auto pb-1">
        {/* Grid lines at 25 %, 50 %, 75 % and 100 %. */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0"
          style={{ height: CHART_HEIGHT }}
        >
          {[0, 0.25, 0.5, 0.75].map((f) => (
            <div
              key={f}
              className="absolute inset-x-0 border-t border-line"
              style={{ top: f * CHART_HEIGHT }}
            />
          ))}
        </div>
        {bars.map(({ label, probability }) => (
          <div
            key={label}
            className="flex min-w-5 flex-1 flex-col items-center"
            style={{ maxWidth: 56 }}
          >
            <div className="relative flex w-full items-end" style={{ height: CHART_HEIGHT }}>
              {showValues && probability > 0 && (
                <span
                  className="absolute inset-x-0 text-center text-[11px] text-ink-muted tabular-nums"
                  style={{ bottom: probability * CHART_HEIGHT + 2 }}
                >
                  {percent.format(probability)}
                </span>
              )}
              <div
                className="w-full rounded-t bg-accent transition-[height] duration-200 motion-reduce:transition-none"
                style={{ height: probability * CHART_HEIGHT }}
              />
            </div>
            <span
              className={`mt-1 font-mono text-[11px] text-ink-muted ${vertical ? 'rotate-180 [writing-mode:vertical-rl]' : ''}`}
            >
              |{label}⟩
            </span>
          </div>
        ))}
      </div>
      {total > bars.length && (
        <p className="text-xs text-ink-muted">{t.state.topOutcomes(bars.length, total)}</p>
      )}
      {summary.outcomes.truncated && <p className="text-xs text-ink-muted">{t.state.truncated}</p>}
      <table className="sr-only">
        <caption>{t.state.probabilities}</caption>
        <thead>
          <tr>
            <th scope="col">{t.state.outcome}</th>
            <th scope="col">{t.state.probability}</th>
          </tr>
        </thead>
        <tbody>
          {bars
            .filter((bar) => bar.probability > 0)
            .map(({ label, probability }) => (
              <tr key={label}>
                <th scope="row">|{label}⟩</th>
                <td>{percent.format(probability)}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </figure>
  )
}
