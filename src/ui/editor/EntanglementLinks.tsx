import { linkedPairs } from '../../state/use-subset'
import type { SubsetSummary } from '../../worker/protocol'
import type { Geometry } from './geometry'

/**
 * Arcs between the wires of correlated qubits at the step shown, in the slot after its column
 * (close level). Thickness and opacity grow with the mutual information (up to 2 bits).
 */
export function EntanglementLinks({
  geometry: g,
  step,
  subset,
}: {
  geometry: Geometry
  step: number
  subset: SubsetSummary
}) {
  if (g.level !== 'close' || step === 0) return null
  const x = g.columnLeft(step - 1) + g.column - 4 * g.zoom
  return (
    <g aria-hidden="true" data-testid="entanglement-links" className="text-entangle">
      {linkedPairs(subset).map(({ a, b, bits }) => {
        const ya = g.wireY(a)
        const yb = g.wireY(b)
        const bulge = (10 + 5 * Math.abs(b - a)) * g.zoom
        const strength = Math.min(2, bits) / 2
        return (
          <path
            key={`${a}-${b}`}
            d={`M${x} ${ya}C${x + bulge} ${ya},${x + bulge} ${yb},${x} ${yb}`}
            fill="none"
            stroke="currentColor"
            strokeWidth={(1 + 3 * strength) * Math.min(1.4, g.zoom)}
            strokeLinecap="round"
            opacity={0.35 + 0.55 * strength}
          />
        )
      })}
    </g>
  )
}
