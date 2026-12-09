import { createContext, useContext } from 'react'
import type { Circuit } from '../../core/circuit'
import type { DragSource, DropTarget } from '../../state/palette'

/** Data attached to draggables. */
export interface DragData {
  readonly source: DragSource
}

/** Data attached to droppables. */
export interface DropData {
  readonly target: DropTarget
}

export interface DragState {
  readonly source: DragSource
  /** `null` while the pointer is over nothing that accepts the drop. */
  readonly target: DropTarget | null
  /** The circuit the drop would produce; `null` when the drop is not possible. */
  readonly preview: Circuit | null
}

export const DragStateContext = createContext<DragState | null>(null)

/** The drag in progress, if any, with the circuit it would produce. */
export function useDragState(): DragState | null {
  return useContext(DragStateContext)
}
