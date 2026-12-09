import {
  type Announcements,
  DndContext,
  type DragEndEvent,
  type DragOverEvent,
  DragOverlay,
  type DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { type ReactNode, useMemo, useState } from 'react'
import type { Circuit } from '../../core/circuit'
import type { Messages } from '../../i18n/messages'
import { shiftOperation, span } from '../../state/circuit-edit'
import { useEditor } from '../../state/editor'
import { applyDrop, type DragSource, type DropTarget, templateOf } from '../../state/palette'
import { useMessages } from '../../state/settings'
import { describeOperation, qubitName } from '../circuit/describe'
import { type DragData, type DragState, DragStateContext, type DropData } from './drag-state'
import { OperationIcon } from './glyphs'

/**
 * Off the circuit, an existing operation is removed when dropped: over the palette (an explicit
 * "remove" droppable) or over nothing at all.
 */
function targetOf(source: DragSource, over: DragOverEvent['over']): DropTarget | null {
  const data = over?.data.current as DropData | undefined
  if (data) return data.target
  return source.type === 'operation' ? { type: 'remove' } : null
}

function sourceOf(active: { data: { current?: unknown } }): DragSource | undefined {
  return (active.data.current as DragData | undefined)?.source
}

function dragIcon(source: DragSource, circuit: Circuit) {
  if (source.type === 'palette') {
    return <OperationIcon op={templateOf(source.item) ?? 'control'} />
  }
  const op = circuit.columns[source.ref.column]?.[source.ref.index]
  if (!op) return null
  const isControl = op.kind !== 'measure' && (op.controls ?? []).includes(source.qubit)
  return <OperationIcon op={isControl ? 'control' : shiftOperation(op, -span(op)[0])} />
}

function sourceName(source: DragSource, circuit: Circuit, t: Messages): string {
  if (source.type === 'palette') return t.gates[source.item].name
  const op = circuit.columns[source.ref.column]?.[source.ref.index]
  return op ? describeOperation(op, t) : ''
}

/** Screen-reader announcements in the interface language, about the circuit `circuit`. */
function announcements(t: Messages, circuit: Circuit): Announcements {
  const position = (target: DropTarget) =>
    target.type === 'cell'
      ? t.editor.position(qubitName(target.cell.qubit), target.cell.column + 1)
      : ''
  return {
    onDragStart: ({ active }) => {
      const source = sourceOf(active)
      // The drag has just started, so the live circuit is the one it started from.
      const live = useEditor.getState().circuit
      return source ? t.editor.announce.picked(sourceName(source, live, t)) : undefined
    },
    onDragOver: ({ active, over }) => {
      const source = sourceOf(active)
      const target = source && targetOf(source, over)
      if (!target) return undefined
      return target.type === 'remove'
        ? t.editor.announce.overRemove
        : t.editor.announce.over(position(target))
    },
    onDragEnd: ({ active, over }) => {
      const source = sourceOf(active)
      if (!source) return undefined
      const target = targetOf(source, over)
      const name = sourceName(source, circuit, t)
      if (!target || !applyDrop(circuit, source, target)) return t.editor.announce.notPlaced(name)
      return target.type === 'remove'
        ? t.editor.announce.removed(name)
        : t.editor.announce.placed(name, position(target))
    },
    onDragCancel: () => t.editor.announce.cancelled,
  }
}

interface Drag {
  readonly source: DragSource
  readonly target: DropTarget | null
  /** The circuit when the drag started; the drop applies to it. */
  readonly circuit: Circuit
}

/** Drag-and-drop for the editor: palette → circuit, moving gates, removing them. */
export function EditorDnd({ children }: { children: ReactNode }) {
  const t = useMessages()
  const circuit = useEditor((s) => s.circuit)
  const edit = useEditor((s) => s.edit)
  const setCursor = useEditor((s) => s.setCursor)
  const [drag, setDrag] = useState<Drag | null>(null)
  // The last drag's starting circuit, for the announcement that follows the drop.
  const [announced, setAnnounced] = useState(circuit)
  // A small movement threshold keeps clicks (select, insert) working on draggable elements.
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))

  const state = useMemo<DragState | null>(() => {
    if (!drag) return null
    const preview = drag.target ? applyDrop(drag.circuit, drag.source, drag.target) : null
    return { source: drag.source, target: drag.target, preview }
  }, [drag])

  const onDragStart = ({ active }: DragStartEvent) => {
    const source = sourceOf(active)
    const current = useEditor.getState().circuit
    setAnnounced(current)
    if (source) setDrag({ source, target: null, circuit: current })
  }
  const onDragOver = ({ over }: DragOverEvent) => {
    setDrag((current) => current && { ...current, target: targetOf(current.source, over) })
  }
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const source = sourceOf(active)
    setDrag(null)
    if (!source) return
    const target = targetOf(source, over)
    if (!target) return
    if (edit((c) => applyDrop(c, source, target)) && target.type === 'cell') {
      setCursor(target.cell)
    }
  }

  return (
    <DndContext
      sensors={sensors}
      accessibility={{
        announcements: announcements(t, announced),
        screenReaderInstructions: { draggable: t.editor.instructions },
      }}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={() => setDrag(null)}
    >
      <DragStateContext.Provider value={state}>{children}</DragStateContext.Provider>
      <DragOverlay dropAnimation={null}>
        {drag ? (
          <div className="pointer-events-none rounded-md bg-panel/80 p-1 shadow-lg ring-1 ring-line">
            {dragIcon(drag.source, drag.circuit)}
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}
