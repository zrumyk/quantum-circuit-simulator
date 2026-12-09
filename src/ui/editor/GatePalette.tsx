import { useDraggable, useDroppable } from '@dnd-kit/core'
import { useEditor } from '../../state/editor'
import {
  insertItem,
  PALETTE_GROUPS,
  type PaletteItemId,
  SHORTCUTS,
  shortcutLabel,
  templateOf,
} from '../../state/palette'
import { useMessages } from '../../state/settings'
import { useTooltip } from '../common/use-tooltip'
import { type DragData, type DropData, useDragState } from './drag-state'
import { OperationIcon } from './glyphs'

function PaletteItem({ item }: { item: PaletteItemId }) {
  const t = useMessages()
  const edit = useEditor((s) => s.edit)
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `palette:${item}`,
    data: { source: { type: 'palette', item } } satisfies DragData,
  })
  const { name, description } = t.gates[item]
  const shortcut = SHORTCUTS[item]
  const { triggerProps, tooltip } = useTooltip(
    <>
      <span className="block font-medium">{name}</span>
      <span className="block text-ink-muted">{description}</span>
      {shortcut && (
        <span className="mt-1 block text-xs text-ink-muted">
          {t.palette.shortcut(shortcutLabel(shortcut))}
        </span>
      )}
    </>,
  )
  // Clicking inserts at the selected cell: the keyboard and pointer alternative to dragging.
  const insert = () => edit((c) => insertItem(c, item, useEditor.getState().cursor))

  return (
    <>
      <button
        ref={setNodeRef}
        type="button"
        {...attributes}
        {...listeners}
        aria-roledescription={undefined}
        aria-label={name}
        {...triggerProps}
        onClick={insert}
        className={`flex min-h-11 min-w-11 cursor-grab touch-none items-center justify-center rounded-md border border-transparent hover:border-line hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent ${
          isDragging ? 'opacity-40' : ''
        }`}
      >
        <OperationIcon op={templateOf(item) ?? 'control'} />
      </button>
      {tooltip}
    </>
  )
}

/**
 * Gates grouped by kind. Drag one onto the circuit, or click it to insert it at the selected
 * cell. Gates dragged from the circuit onto the palette are removed.
 */
export function GatePalette() {
  const t = useMessages()
  const drag = useDragState()
  const { setNodeRef, isOver } = useDroppable({
    id: 'palette',
    data: { target: { type: 'remove' } } satisfies DropData,
  })
  const removing = drag?.source.type === 'operation'

  return (
    <div
      ref={setNodeRef}
      className={`flex flex-col gap-3 rounded-md ${removing && isOver ? 'bg-danger/10 ring-2 ring-danger' : ''}`}
    >
      <p className="text-xs text-ink-muted">{removing ? t.palette.removeHint : t.palette.hint}</p>
      {PALETTE_GROUPS.map((group) => (
        <section key={group.id} aria-label={t.palette.groups[group.id]}>
          <h3 className="mb-1 text-xs font-semibold tracking-wide text-ink-muted uppercase">
            {t.palette.groups[group.id]}
          </h3>
          <div className="flex flex-wrap gap-1">
            {group.items.map((item) => (
              <PaletteItem key={item} item={item} />
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
