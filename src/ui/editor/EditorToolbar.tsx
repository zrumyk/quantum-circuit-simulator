import { type ReactNode, useEffect } from 'react'
import {
  addQubit,
  clearCircuit,
  deleteColumn,
  EDITOR_MAX_QUBITS,
  insertColumn,
  removeQubit,
} from '../../state/circuit-edit'
import { useEditor } from '../../state/editor'
import { useMessages } from '../../state/settings'
import { qubitName } from '../circuit/describe'
import { isTypingTarget } from '../common/keys'

function ToolButton({
  onClick,
  disabled,
  title,
  children,
}: {
  onClick: () => void
  disabled?: boolean
  title?: string
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className="rounded-md border border-line bg-panel px-2.5 py-1 text-sm hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-40"
    >
      {children}
    </button>
  )
}

/** Undo and redo from anywhere in the app, except while typing in a field. */
function useUndoShortcuts() {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || isTypingTarget(event.target)) return
      const key = event.key.toLowerCase()
      const { undo, redo } = useEditor.getState()
      if (key === 'z' && !event.shiftKey) undo()
      else if ((key === 'z' && event.shiftKey) || key === 'y') redo()
      else return
      event.preventDefault()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])
}

/** Undo/redo, qubits, steps and clearing. Every action is undoable. */
export function EditorToolbar() {
  const t = useMessages()
  const circuit = useEditor((s) => s.circuit)
  const cursor = useEditor((s) => s.cursor)
  const canUndo = useEditor((s) => s.past.length > 0)
  const canRedo = useEditor((s) => s.future.length > 0)
  const edit = useEditor((s) => s.edit)
  const undo = useEditor((s) => s.undo)
  const redo = useEditor((s) => s.redo)
  useUndoShortcuts()

  return (
    <div
      role="toolbar"
      aria-label={t.editor.toolbar.label}
      className="flex flex-wrap items-center gap-1.5"
    >
      <ToolButton onClick={undo} disabled={!canUndo} title="Ctrl+Z">
        {t.editor.toolbar.undo}
      </ToolButton>
      <ToolButton onClick={redo} disabled={!canRedo} title="Ctrl+Y">
        {t.editor.toolbar.redo}
      </ToolButton>
      <span className="mx-1 h-5 w-px bg-line" aria-hidden="true" />
      <ToolButton onClick={() => edit(addQubit)} disabled={circuit.numQubits >= EDITOR_MAX_QUBITS}>
        {t.editor.toolbar.addQubit}
      </ToolButton>
      <ToolButton
        onClick={() => edit((c) => removeQubit(c, cursor.qubit))}
        disabled={circuit.numQubits <= 1}
      >
        {t.editor.toolbar.removeQubit(qubitName(cursor.qubit))}
      </ToolButton>
      <span className="mx-1 h-5 w-px bg-line" aria-hidden="true" />
      <ToolButton
        onClick={() => edit((c) => insertColumn(c, cursor.column))}
        disabled={cursor.column >= circuit.columns.length}
        title="Insert"
      >
        {t.editor.toolbar.insertStep}
      </ToolButton>
      <ToolButton
        onClick={() => edit((c) => deleteColumn(c, cursor.column))}
        disabled={cursor.column >= circuit.columns.length}
        title="Shift+Delete"
      >
        {t.editor.toolbar.deleteStep}
      </ToolButton>
      <span className="mx-1 h-5 w-px bg-line" aria-hidden="true" />
      <ToolButton onClick={() => edit(clearCircuit)} disabled={circuit.columns.length === 0}>
        {t.editor.toolbar.clear}
      </ToolButton>
    </div>
  )
}
