import { Component, lazy, type ReactNode, Suspense, useId, useState } from 'react'
import { useMessages } from '../../state/settings'
import { qubitName } from '../circuit/describe'
import { BlochMini } from './BlochMini'
import { useBlochLabel } from './label'
import { blochAt, blochLength } from './projection'
import { hasWebGL } from './webgl'

const BlochSphere3D = lazy(() => import('./BlochSphere3D'))

/** Falls back to the 2D picture if the 3D sphere fails (for example, WebGL is lost). */
class Fallback extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  override render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

/**
 * Every qubit's Bloch sphere as a small 2D picture, and the selected one large in 3D. A vector
 * shorter than the radius means the qubit is entangled with others.
 */
export function BlochPanel({
  bloch,
  qubits,
}: {
  bloch: Float64Array
  /** The qubits to show (for example, the visible ones). */
  qubits: readonly number[]
}) {
  const t = useMessages()
  const label = useBlochLabel()
  const groupName = useId()
  const [chosen, setChosen] = useState(qubits[0] ?? 0)
  const selected = qubits.includes(chosen) ? chosen : (qubits[0] ?? 0)
  const vector = blochAt(bloch, selected)
  const big = <BlochMini x={vector[0]} y={vector[1]} z={vector[2]} size={180} />
  const entangled = qubits.some((q) => blochLength(...blochAt(bloch, q)) < 1 - 1e-6)

  return (
    <section aria-label={t.bloch.title} className="flex flex-col gap-2">
      <h4 className="text-sm font-medium">{t.bloch.title}</h4>
      <div className="flex flex-wrap items-start gap-4">
        <div className="flex flex-col items-center gap-1">
          {hasWebGL() ? (
            <Fallback fallback={big}>
              <Suspense fallback={big}>
                <BlochSphere3D
                  x={vector[0]}
                  y={vector[1]}
                  z={vector[2]}
                  label={label(selected, vector)}
                  hint={t.bloch.turn}
                  size={200}
                />
              </Suspense>
            </Fallback>
          ) : (
            <figure className="m-0">
              {big}
              <figcaption className="sr-only">{label(selected, vector)}</figcaption>
            </figure>
          )}
          <span className="font-mono text-xs text-ink-muted">{qubitName(selected)}</span>
        </div>
        <div className="flex max-w-full flex-1 flex-col gap-2">
          <fieldset className="flex flex-wrap gap-1">
            <legend className="sr-only">{t.bloch.choose}</legend>
            {qubits.map((q) => {
              const v = blochAt(bloch, q)
              return (
                <label
                  key={q}
                  className={`flex cursor-pointer flex-col items-center rounded-md border px-1 pt-1 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent ${
                    q === selected
                      ? 'border-accent bg-accent/10'
                      : 'border-transparent hover:bg-surface'
                  }`}
                >
                  <input
                    type="radio"
                    name={groupName}
                    checked={q === selected}
                    onChange={() => setChosen(q)}
                    aria-label={label(q, v)}
                    className="sr-only"
                  />
                  <BlochMini x={v[0]} y={v[1]} z={v[2]} size={36} />
                  <span aria-hidden="true" className="font-mono text-[11px] text-ink-muted">
                    {qubitName(q)}
                  </span>
                </label>
              )
            })}
          </fieldset>
          {entangled && <p className="text-xs text-ink-muted">{t.bloch.shortHint}</p>}
        </div>
      </div>
    </section>
  )
}
