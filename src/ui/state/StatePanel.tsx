import type { Circuit } from '../../core/circuit'
import { basisLabel } from '../../core/state-vector'
import { useMessages, useSettings } from '../../state/settings'
import type { SimulationStatus } from '../../state/use-simulation'
import { hasMeasurements, useWorkspace } from '../../state/workspace'
import type { RunSummary } from '../../worker/protocol'

function ProbabilityTable({ result }: { result: RunSummary }) {
  const t = useMessages()
  const language = useSettings((s) => s.language)
  const final = result.columns.at(-1)
  if (!final) return null
  const percent = new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 1 })
  const rows = Array.from(final.outcomes.indices, (index, k) => ({
    label: basisLabel(index, result.numQubits),
    probability: final.outcomes.probabilities[k] ?? 0,
  }))

  return (
    <table className="w-full max-w-xl border-separate border-spacing-y-1 text-sm">
      <caption className="mb-1 text-left font-medium">{t.state.probabilities}</caption>
      <thead className="sr-only">
        <tr>
          <th scope="col">{t.state.outcome}</th>
          <th scope="col" colSpan={2}>
            {t.state.probability}
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ label, probability }) => (
          <tr key={label}>
            <th scope="row" className="w-16 pr-2 text-left font-mono font-normal">
              |{label}⟩
            </th>
            <td className="w-16 pr-2 text-right tabular-nums">{percent.format(probability)}</td>
            <td aria-hidden="true" className="w-full">
              <div className="h-4 overflow-hidden rounded bg-line">
                <div
                  className="h-full rounded bg-accent"
                  style={{ width: `${(probability * 100).toFixed(2)}%` }}
                />
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Measurements({ result }: { result: RunSummary }) {
  const t = useMessages()
  const measureAgain = useWorkspace((s) => s.measureAgain)
  const records = result.columns.flatMap((c) => c.measurements)

  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <span>
        {t.state.measured}:{' '}
        <span className="font-mono">
          {records.map((m) => `q${m.qubit} = ${m.outcome}`).join(', ')}
        </span>
      </span>
      <button
        type="button"
        onClick={measureAgain}
        className="rounded-md bg-accent px-3 py-1 text-accent-ink hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        {t.state.measureAgain}
      </button>
      <p className="w-full text-ink-muted">{t.state.collapsedNote}</p>
    </div>
  )
}

/** Result of the latest run: status line, probabilities of the final state, measurements. */
export function StatePanel({ circuit, status }: { circuit: Circuit; status: SimulationStatus }) {
  const t = useMessages()
  const language = useSettings((s) => s.language)
  const result =
    status.status === 'done' ? status.result : status.status === 'running' ? status.previous : null

  return (
    <div className="flex flex-col gap-4">
      <output aria-live="polite" className="block text-sm text-ink-muted">
        {status.status === 'running' && t.state.running}
        {status.status === 'error' && t.state.error(status.message)}
        {status.status === 'done' &&
          t.state.summary(
            status.result.numQubits,
            new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(
              status.result.durationMs,
            ),
          )}
      </output>
      {result && (
        <div className={status.status === 'running' ? 'opacity-60' : undefined}>
          <ProbabilityTable result={result} />
        </div>
      )}
      {result && hasMeasurements(circuit) && <Measurements result={result} />}
    </div>
  )
}
