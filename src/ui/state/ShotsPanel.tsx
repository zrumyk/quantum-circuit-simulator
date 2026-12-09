import { useEffect, useId, useRef, useState } from 'react'
import type { Circuit } from '../../core/circuit'
import { randomSeed } from '../../core/random'
import { MAX_SHOTS } from '../../core/shots'
import { useMessages, useSettings } from '../../state/settings'
import { useSimulationClient } from '../../state/use-simulation'
import { subsetLabel } from '../../state/use-subset'
import { useWorkspace } from '../../state/workspace'
import { SupersededError } from '../../worker/client'
import type { ShotsResult } from '../../worker/protocol'
import { qubitName } from '../circuit/describe'
import { topCounts } from './shot-bars'

const BAR_HEIGHT = 120
const DEFAULT_SHOTS = 1024

type Run =
  | { readonly status: 'idle' }
  | { readonly status: 'running'; readonly id: number }
  | { readonly status: 'done'; readonly result: ShotsResult; readonly circuit: Circuit }
  | { readonly status: 'error'; readonly message: string }

const inputClass =
  'h-8 rounded-md border border-line bg-panel px-2 text-sm tabular-nums focus-visible:outline-2 focus-visible:outline-accent'
const buttonClass =
  'h-8 rounded-md border border-line bg-panel px-3 text-sm hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-40'

/**
 * Runs the circuit many times and shows how often each measured outcome came up, next to the
 * seed that makes the run reproducible.
 */
export function ShotsPanel({ circuit }: { circuit: Circuit }) {
  const t = useMessages()
  const language = useSettings((s) => s.language)
  const client = useSimulationClient()
  const workspaceSeed = useWorkspace((s) => s.seed)
  const [shots, setShots] = useState(DEFAULT_SHOTS)
  const [seed, setSeed] = useState(workspaceSeed)
  const [run, setRun] = useState<Run>({ status: 'idle' })
  const active = useRef<number | null>(null)
  const shotsId = useId()
  const seedId = useId()
  const number = new Intl.NumberFormat(language)
  const percent = new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 1 })

  useEffect(
    () => () => {
      if (active.current !== null) client.cancel(active.current)
    },
    [client],
  )

  const valid = Number.isInteger(shots) && shots >= 1 && shots <= MAX_SHOTS
  const start = () => {
    if (!valid) return
    const job = client.shots(circuit, seed >>> 0, shots)
    active.current = job.id
    setRun({ status: 'running', id: job.id })
    job.promise.then(
      (result) => {
        if (active.current !== job.id) return
        active.current = null
        setRun({ status: 'done', result, circuit })
      },
      (error: unknown) => {
        if (active.current !== job.id) return
        active.current = null
        if (error instanceof SupersededError) setRun({ status: 'idle' })
        else setRun({ status: 'error', message: error instanceof Error ? error.message : '' })
      },
    )
  }
  const cancel = () => {
    if (active.current !== null) client.cancel(active.current)
  }

  const result = run.status === 'done' ? run.result : null
  const { bars, hidden } = result ? topCounts(result) : { bars: [], hidden: 0 }
  const highest = Math.max(1, ...bars.map((b) => b.count))
  const order = result ? result.qubits.toReversed().map(qubitName).join(' ') : ''

  return (
    <section aria-labelledby={`${shotsId}-title`} className="flex flex-col gap-3">
      <h4 id={`${shotsId}-title`} className="text-sm font-medium">
        {t.shots.title}
      </h4>
      <p className="text-xs text-ink-muted">{t.shots.hint}</p>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          start()
        }}
      >
        <label htmlFor={shotsId} className="flex flex-col gap-1 text-xs text-ink-muted">
          {t.shots.count}
          <input
            id={shotsId}
            type="number"
            min={1}
            max={MAX_SHOTS}
            step={1}
            value={Number.isNaN(shots) ? '' : shots}
            onChange={(event) => setShots(event.target.valueAsNumber)}
            aria-invalid={!valid}
            className={`${inputClass} w-28`}
          />
        </label>
        <label htmlFor={seedId} className="flex flex-col gap-1 text-xs text-ink-muted">
          {t.shots.seed}
          <input
            id={seedId}
            type="number"
            min={0}
            step={1}
            value={Number.isNaN(seed) ? '' : seed}
            onChange={(event) => setSeed(Math.trunc(event.target.valueAsNumber))}
            className={`${inputClass} w-32`}
          />
        </label>
        <button type="button" className={buttonClass} onClick={() => setSeed(randomSeed())}>
          {t.shots.newSeed}
        </button>
        {run.status === 'running' ? (
          <button type="button" className={buttonClass} onClick={cancel}>
            {t.shots.cancel}
          </button>
        ) : (
          <button
            type="submit"
            disabled={!valid || Number.isNaN(seed)}
            className="h-8 rounded-md bg-accent px-3 text-sm text-accent-ink hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-40"
          >
            {t.shots.run}
          </button>
        )}
      </form>
      {!valid && <p className="text-xs text-danger">{t.shots.invalid(MAX_SHOTS)}</p>}
      <output aria-live="polite" className="block text-xs text-ink-muted">
        {run.status === 'running' && t.shots.running}
        {run.status === 'error' && t.state.error(run.message)}
        {result &&
          t.shots.summary(
            number.format(result.shots),
            String(result.seed),
            result.sampledAtEnd,
            new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(result.durationMs),
          )}
      </output>
      {result && run.status === 'done' && run.circuit !== circuit && (
        <p className="text-xs text-ink-muted">{t.shots.stale}</p>
      )}
      {result && (
        <figure className="m-0 flex flex-col gap-2">
          <figcaption className="text-xs text-ink-muted">
            {t.shots.outcomes} <span className="font-mono">({order})</span>
          </figcaption>
          <div aria-hidden="true" className="flex items-end gap-1 overflow-x-auto pt-5 pb-1">
            {bars.map(({ value, count }) => (
              <div
                key={value}
                className="flex min-w-5 flex-1 flex-col items-center"
                style={{ maxWidth: 56 }}
              >
                <div className="relative flex w-full items-end" style={{ height: BAR_HEIGHT }}>
                  {bars.length <= 16 && (
                    <span
                      className="absolute inset-x-0 text-center text-[11px] text-ink-muted tabular-nums"
                      style={{ bottom: (count / highest) * BAR_HEIGHT + 2 }}
                    >
                      {number.format(count)}
                    </span>
                  )}
                  <div
                    className="w-full rounded-t bg-accent"
                    style={{ height: (count / highest) * BAR_HEIGHT }}
                  />
                </div>
                <span
                  className={`mt-1 font-mono text-[11px] text-ink-muted ${
                    result.qubits.length > 3 ? 'rotate-180 [writing-mode:vertical-rl]' : ''
                  }`}
                >
                  {subsetLabel(value, result.qubits)}
                </span>
              </div>
            ))}
          </div>
          {hidden > 0 && <p className="text-xs text-ink-muted">{t.shots.more(hidden)}</p>}
          <table className="sr-only">
            <caption>{`${t.shots.outcomes} (${order})`}</caption>
            <thead>
              <tr>
                <th scope="col">{t.state.outcome}</th>
                <th scope="col">{t.shots.counts}</th>
                <th scope="col">{t.shots.frequency}</th>
              </tr>
            </thead>
            <tbody>
              {bars.map(({ value, count }) => (
                <tr key={value}>
                  <th scope="row">{subsetLabel(value, result.qubits)}</th>
                  <td>{number.format(count)}</td>
                  <td>{percent.format(count / result.shots)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </figure>
      )}
    </section>
  )
}
