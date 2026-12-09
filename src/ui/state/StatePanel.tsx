import type { Circuit } from '../../core/circuit'
import { amplitudeData } from '../../state/amplitudes'
import { captionFor } from '../../state/captions'
import { currentStep, usePlayer } from '../../state/player'
import { useMessages, useSettings } from '../../state/settings'
import type { SimulationStatus } from '../../state/use-simulation'
import { hasMeasurements, useWorkspace } from '../../state/workspace'
import type { RunSummary } from '../../worker/protocol'
import { qubitName } from '../circuit/describe'
import { captionText } from './caption-text'
import { BlochPanel } from '../bloch/BlochPanel'
import { MathPanel } from '../math/MathPanel'
import { AmplitudeView } from './AmplitudeView'
import { Player } from './Player'

function Measurements({ result, step }: { result: RunSummary; step: number }) {
  const t = useMessages()
  const measureAgain = useWorkspace((s) => s.measureAgain)
  const records = result.columns.slice(0, step + 1).flatMap((c) => c.measurements)

  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      {records.length > 0 && (
        <span>
          {t.state.measured}:{' '}
          <span className="font-mono">
            {records.map((m) => `${qubitName(m.qubit)} = ${m.outcome}`).join(', ')}
          </span>
        </span>
      )}
      <button
        type="button"
        onClick={measureAgain}
        className="rounded-md bg-accent px-3 py-1 text-accent-ink hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        {t.state.measureAgain}
      </button>
      {records.length > 0 && <p className="w-full text-ink-muted">{t.state.collapsedNote}</p>}
    </div>
  )
}

/**
 * The state at the player's current step: player controls, a one-line caption, the probability
 * histogram and the measurements so far. While a new run is computed the previous result stays,
 * dimmed.
 */
export function StatePanel({ circuit, status }: { circuit: Circuit; status: SimulationStatus }) {
  const t = useMessages()
  const language = useSettings((s) => s.language)
  const captions = useSettings((s) => s.captions)
  const result =
    status.status === 'done' ? status.result : status.status === 'running' ? status.previous : null
  const total = (result?.columns.length ?? circuit.columns.length + 1) || 1
  const step = usePlayer((s) => currentStep(s, total))
  const summary = result?.columns[step]
  // A stale result may belong to an older circuit; only caption it when it matches.
  const caption =
    result && result.columns.length === circuit.columns.length + 1
      ? captionText(captionFor(circuit, result, step), t, language)
      : null

  return (
    <div className="flex flex-col gap-4">
      <Player total={total} />
      {captions && caption && (
        <p aria-live="polite" className="rounded-md bg-accent/10 px-3 py-2 text-sm">
          {caption}
        </p>
      )}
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
      {result && summary && (
        <div className={status.status === 'running' ? 'opacity-60' : undefined}>
          <h3 className="mb-2 text-sm text-ink-muted">
            {step === 0 ? t.state.initialState : t.state.afterStep(step)}
          </h3>
          <AmplitudeView data={amplitudeData(summary.outcomes, result.numQubits)} />
          <div className="mt-4">
            <BlochPanel
              bloch={summary.bloch}
              qubits={Array.from({ length: result.numQubits }, (_, q) => q)}
            />
          </div>
        </div>
      )}
      {result && summary && (
        <MathPanel
          operations={step > 0 ? (circuit.columns[step - 1] ?? []) : []}
          step={step}
          amplitudes={amplitudeData(summary.outcomes, result.numQubits)}
          bloch={summary.bloch}
          qubitP1={summary.qubitP1}
        />
      )}
      {result && hasMeasurements(circuit) && <Measurements result={result} step={step} />}
    </div>
  )
}
