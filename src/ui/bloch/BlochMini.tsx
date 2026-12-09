import { DEPTH, blochLength, project } from './projection'

/**
 * A light 2D Bloch sphere: outline, equator and the state's vector. The vector is shorter than
 * the radius when the qubit is entangled with others (or mixed); at the centre it has no
 * direction at all. Decorative: callers give the numbers to screen readers.
 */
export function BlochMini({
  x,
  y,
  z,
  size = 40,
  className,
  left,
  top,
}: {
  x: number
  y: number
  z: number
  size?: number
  className?: string
  /** Position when nested inside another SVG drawing. */
  left?: number
  top?: number
}) {
  const r = size / 2 - 2
  const c = size / 2
  const tip = project(x, y, z)
  const length = blochLength(x, y, z)
  const tx = c + tip.x * r
  const ty = c + tip.y * r
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      width={size}
      height={size}
      aria-hidden="true"
      className={className}
      {...(left === undefined ? {} : { x: left })}
      {...(top === undefined ? {} : { y: top })}
    >
      <circle cx={c} cy={c} r={r} className="fill-panel stroke-line" strokeWidth={1.25} />
      <ellipse
        cx={c}
        cy={c}
        rx={r}
        ry={r * DEPTH}
        className="fill-none stroke-line"
        strokeWidth={1}
        strokeDasharray="2 2"
      />
      <line x1={c} x2={c} y1={c - r} y2={c + r} className="stroke-line" strokeWidth={0.75} />
      {length > 0.02 ? (
        <>
          <line
            x1={c}
            y1={c}
            x2={tx}
            y2={ty}
            className="stroke-accent"
            strokeWidth={Math.max(1.5, size / 22)}
            strokeLinecap="round"
          />
          <circle cx={tx} cy={ty} r={Math.max(1.75, size / 18)} className="fill-accent" />
        </>
      ) : (
        <circle cx={c} cy={c} r={Math.max(1.5, size / 24)} className="fill-ink-muted" />
      )}
    </svg>
  )
}
