import type { Operation } from '../../core/circuit'
import { gateMatrix, GATES } from '../../core/gates'
import type { AmplitudeData } from '../../state/amplitudes'
import { useMessages } from '../../state/settings'
import { describeOperation, qubitName } from '../circuit/describe'
import { formatComplex, formatReal } from './format'
import { ketTerms } from './ket'

type Cell = readonly [number, number]

const SWAP: readonly (readonly Cell[])[] = [
  [
    [1, 0],
    [0, 0],
    [0, 0],
    [0, 0],
  ],
  [
    [0, 0],
    [0, 0],
    [1, 0],
    [0, 0],
  ],
  [
    [0, 0],
    [1, 0],
    [0, 0],
    [0, 0],
  ],
  [
    [0, 0],
    [0, 0],
    [0, 0],
    [1, 0],
  ],
]

/** A matrix in brackets, as a table. */
export function MatrixTable({
  rows,
  label,
}: {
  rows: readonly (readonly Cell[])[]
  label: string
}) {
  return (
    <table
      aria-label={label}
      className="[border-radius:4px] border-x-2 border-ink-muted font-mono text-xs tabular-nums"
    >
      <tbody>
        {rows.map((row, r) => (
          // oxlint-disable-next-line react/no-array-index-key -- matrix positions are the identity
          <tr key={r}>
            {row.map(([re, im], c) => (
              // oxlint-disable-next-line react/no-array-index-key -- matrix positions are the identity
              <td key={c} className="px-2 py-0.5 text-center">
                {formatComplex(re, im)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function operationMatrix(op: Operation): readonly (readonly Cell[])[] | null {
  if (op.kind === 'measure') return null
  if (op.kind === 'swap') return SWAP
  const [a, b, c, d] = gateMatrix(op.gate, op.params ?? [])
  return [
    [
      [a.re, a.im],
      [b.re, b.im],
    ],
    [
      [c.re, c.im],
      [d.re, d.im],
    ],
  ]
}

function OperationMath({ op }: { op: Operation }) {
  const t = useMessages()
  const name = describeOperation(op, t)
  const matrix = operationMatrix(op)
  const controls = op.kind === 'measure' ? [] : (op.controls ?? [])
  return (
    <li className="flex flex-col gap-1">
      <span className="text-sm">{name}</span>
      {matrix && (
        <MatrixTable
          rows={matrix}
          label={t.math.matrix(op.kind === 'gate' ? GATES[op.gate].symbol : 'SWAP')}
        />
      )}
      {op.kind === 'swap' && <span className="text-xs text-ink-muted">{t.math.swap}</span>}
      {controls.length > 0 && (
        <span className="text-xs text-ink-muted">
          {t.math.controlled(controls.map(qubitName).join(', '))}
        </span>
      )}
      {op.kind === 'measure' && (
        <span className="text-xs text-ink-muted">{t.math.measure(qubitName(op.target))}</span>
      )}
    </li>
  )
}

/**
 * Formulas and numbers on demand, collapsed by default: the matrices of the step's operations,
 * the state as a ket, and each qubit's probability and Bloch vector.
 */
export function MathPanel({
  operations,
  step,
  amplitudes,
  bloch,
  qubitP1,
}: {
  /** The operations of the step shown; ignored at step 0. */
  operations: readonly Operation[]
  step: number
  /** `null` when amplitudes are not shown (for example a partial view). */
  amplitudes: AmplitudeData | null
  bloch: Float64Array
  qubitP1: Float64Array
}) {
  const t = useMessages()
  const ket = amplitudes ? ketTerms(amplitudes) : null

  return (
    <details className="rounded-md border border-line bg-panel">
      <summary className="cursor-pointer px-3 py-1.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-accent">
        {t.math.title}
      </summary>
      <div className="flex flex-col gap-4 px-3 pt-1 pb-3">
        <section>
          <h4 className="mb-1 text-xs font-semibold text-ink-muted">{t.math.operations}</h4>
          {step === 0 ? (
            <p className="text-sm">{t.math.initial}</p>
          ) : operations.length === 0 ? (
            <p className="text-sm">{t.math.empty}</p>
          ) : (
            <ul className="flex flex-wrap gap-6">
              {operations.map((op, k) => (
                // oxlint-disable-next-line react/no-array-index-key -- order within a column is the identity
                <OperationMath key={k} op={op} />
              ))}
            </ul>
          )}
        </section>
        {ket && (
          <section>
            <h4 className="mb-1 text-xs font-semibold text-ink-muted">{t.math.state}</h4>
            <p className="font-mono text-sm break-words">
              {t.math.ket(ket.text)}
              {ket.more > 0 && (
                <span className="text-ink-muted"> {t.math.moreTerms(ket.more)}</span>
              )}
            </p>
          </section>
        )}
        <section>
          <h4 className="mb-1 text-xs font-semibold text-ink-muted">{t.math.qubits}</h4>
          <table className="font-mono text-xs tabular-nums">
            <thead>
              <tr className="text-ink-muted">
                <th scope="col" className="pr-4 text-left font-normal">
                  {t.math.qubit}
                </th>
                <th scope="col" className="pr-4 text-right font-normal">
                  P(1)
                </th>
                <th scope="col" className="pr-4 text-right font-normal">
                  x
                </th>
                <th scope="col" className="pr-4 text-right font-normal">
                  y
                </th>
                <th scope="col" className="pr-4 text-right font-normal">
                  z
                </th>
                <th scope="col" className="text-right font-normal">
                  {t.math.length}
                </th>
              </tr>
            </thead>
            <tbody>
              {Array.from(qubitP1, (p, q) => {
                const x = bloch[3 * q] ?? 0
                const y = bloch[3 * q + 1] ?? 0
                const z = bloch[3 * q + 2] ?? 0
                return (
                  <tr key={q}>
                    <th scope="row" className="pr-4 text-left font-normal">
                      {qubitName(q)}
                    </th>
                    <td className="pr-4 text-right">{formatReal(p)}</td>
                    <td className="pr-4 text-right">{formatReal(x)}</td>
                    <td className="pr-4 text-right">{formatReal(y)}</td>
                    <td className="pr-4 text-right">{formatReal(z)}</td>
                    <td className="text-right">{formatReal(Math.hypot(x, y, z))}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <p className="mt-1 text-xs text-ink-muted">{t.math.lengthHint}</p>
        </section>
      </div>
    </details>
  )
}
