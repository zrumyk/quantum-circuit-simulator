import type { MeasureStage } from '../../state/animation'
import type { MeasurementRecord } from '../../core/simulator'
import { useMessages, useSettings } from '../../state/settings'
import { qubitName } from '../circuit/describe'

/**
 * The measurement part of a step's animation: first the probabilities of 0 and 1, then the
 * sampled outcome, then the collapse onto it.
 */
export function MeasurementStageView({
  records,
  stage,
}: {
  records: readonly MeasurementRecord[]
  stage: MeasureStage
}) {
  const t = useMessages()
  const language = useSettings((s) => s.language)
  const percent = new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 0 })
  return (
    <div
      aria-hidden="true"
      data-stage={stage}
      className="flex flex-col gap-1.5 rounded-md border border-line bg-panel px-3 py-2"
    >
      <p className="text-xs font-medium text-ink-muted">{t.measureStage[stage]}</p>
      {records.map((m) => {
        const p1 = m.outcome === 1 ? m.probability : 1 - m.probability
        return (
          <div key={m.qubit} className="flex items-center gap-2 text-xs">
            <span className="w-8 font-mono">{qubitName(m.qubit)}</span>
            {([0, 1] as const).map((bit) => {
              const p = bit === 1 ? p1 : 1 - p1
              const chosen = bit === m.outcome
              const shown = stage === 'collapse' ? (chosen ? 1 : 0) : p
              const highlight = stage !== 'probabilities' && chosen
              return (
                <span key={bit} className="flex flex-1 items-center gap-1">
                  <span className="font-mono">{bit}</span>
                  <span className="relative h-2.5 flex-1 overflow-hidden rounded bg-line">
                    <span
                      className={`absolute inset-y-0 left-0 rounded transition-[width] duration-300 motion-reduce:transition-none ${
                        highlight ? 'bg-accent' : 'bg-ink-muted/50'
                      }`}
                      style={{ width: `${shown * 100}%` }}
                    />
                  </span>
                  <span className="w-9 text-right tabular-nums">{percent.format(shown)}</span>
                </span>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}
