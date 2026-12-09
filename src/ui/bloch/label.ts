import { useMessages } from '../../state/settings'
import { qubitName } from '../circuit/describe'
import { formatReal } from '../math/format'
import { blochLength } from './projection'

/** Spoken description of one qubit's Bloch vector. */
export function useBlochLabel() {
  const t = useMessages()
  return (q: number, [x, y, z]: readonly [number, number, number]) =>
    t.bloch.vector(
      qubitName(q),
      formatReal(x, 2),
      formatReal(y, 2),
      formatReal(z, 2),
      formatReal(blochLength(x, y, z), 2),
    )
}
