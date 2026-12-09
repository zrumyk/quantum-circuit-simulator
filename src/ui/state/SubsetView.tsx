import type { SubsetSummary } from '../../worker/protocol'
import { linkedPairs, subsetLabel } from '../../state/use-subset'
import { useMessages, useSettings } from '../../state/settings'
import { qubitName } from '../circuit/describe'
import { formatReal } from '../math/format'

const BAR_HEIGHT = 120

/** Joint marginal probabilities of a subset of qubits as bars, with a table for screen readers. */
export function MarginalView({ subset }: { subset: SubsetSummary }) {
  const t = useMessages()
  const language = useSettings((s) => s.language)
  const percent = new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 1 })
  const { qubits, marginals } = subset
  const order = `${qubits.toReversed().map(qubitName).join(' ')}`

  if (marginals.length === 0) return <p className="text-sm text-ink-muted">{t.subset.tooMany}</p>
  return (
    <figure className="m-0 flex flex-col gap-2">
      <figcaption className="text-sm font-medium">
        {t.subset.marginals} <span className="font-mono text-xs text-ink-muted">({order})</span>
      </figcaption>
      <div aria-hidden="true" className="flex items-end gap-1 overflow-x-auto pt-5 pb-1">
        {Array.from(marginals, (p, value) => (
          <div
            key={value}
            className="flex min-w-5 flex-1 flex-col items-center"
            style={{ maxWidth: 56 }}
          >
            <div className="relative flex w-full items-end" style={{ height: BAR_HEIGHT }}>
              {marginals.length <= 16 && p > 1e-6 && (
                <span
                  className="absolute inset-x-0 text-center text-[11px] text-ink-muted tabular-nums"
                  style={{ bottom: p * BAR_HEIGHT + 2 }}
                >
                  {percent.format(p)}
                </span>
              )}
              <div
                className="w-full rounded-t bg-ink-muted/60 transition-[height] duration-200 motion-reduce:transition-none"
                style={{ height: p * BAR_HEIGHT }}
              />
            </div>
            <span
              className={`mt-1 font-mono text-[11px] text-ink-muted ${qubits.length > 3 ? 'rotate-180 [writing-mode:vertical-rl]' : ''}`}
            >
              {subsetLabel(value, qubits)}
            </span>
          </div>
        ))}
      </div>
      <table className="sr-only">
        <caption>{`${t.subset.marginals} (${order})`}</caption>
        <thead>
          <tr>
            <th scope="col">{t.state.outcome}</th>
            <th scope="col">{t.state.probability}</th>
          </tr>
        </thead>
        <tbody>
          {Array.from(marginals, (p, value) =>
            p > 1e-6 ? (
              <tr key={value}>
                <th scope="row">{subsetLabel(value, qubits)}</th>
                <td>{percent.format(p)}</td>
              </tr>
            ) : null,
          )}
        </tbody>
      </table>
    </figure>
  )
}

/**
 * Which visible qubits are correlated, by mutual information (2 bits for a Bell pair, 1 bit for
 * a classical correlation), and which are entangled only with qubits outside the view.
 */
export function EntanglementList({
  subset,
  bloch,
  loading,
}: {
  subset: SubsetSummary
  bloch: Float64Array
  loading: boolean
}) {
  const t = useMessages()
  const pairs = linkedPairs(subset)
  const linked = new Set(pairs.flatMap((p) => [p.a, p.b]))
  const outside = subset.qubits.filter((q) => {
    const length = Math.hypot(bloch[3 * q] ?? 0, bloch[3 * q + 1] ?? 0, bloch[3 * q + 2] ?? 0)
    return length < 1 - 1e-6 && !linked.has(q)
  })
  return (
    <section className={loading ? 'opacity-60' : undefined}>
      <h4 className="mb-1 text-sm font-medium">{t.subset.entanglement}</h4>
      <p className="mb-1 text-xs text-ink-muted">{t.subset.entanglementHint}</p>
      {pairs.length === 0 && outside.length === 0 ? (
        <p className="text-sm">{t.subset.none}</p>
      ) : (
        <ul className="flex flex-col gap-0.5 text-sm">
          {pairs.map(({ a, b, bits }) => (
            <li key={`${a}-${b}`} className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="inline-block h-1 rounded bg-entangle"
                style={{ width: 8 + 16 * Math.min(2, bits) }}
              />
              {t.subset.pair(
                qubitName(a),
                qubitName(b),
                formatReal(bits, 2),
                Number(formatReal(bits, 2).replace('−', '-')),
              )}
            </li>
          ))}
          {outside.map((q) => (
            <li key={q} className="text-ink-muted">
              {t.subset.outside(qubitName(q))}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
