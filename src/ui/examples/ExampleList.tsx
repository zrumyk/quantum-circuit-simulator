import { useEditor } from '../../state/editor'
import { useMessages } from '../../state/settings'
import { DEMO_IDS, DEMOS } from '../../state/workspace'

/** Example circuits; choosing one loads it into the editor (undoable). */
export function ExampleList() {
  const t = useMessages()
  const load = useEditor((s) => s.load)

  return (
    <ul className="flex flex-col gap-1">
      {DEMO_IDS.map((id) => (
        <li key={id}>
          <button
            type="button"
            onClick={() => load(DEMOS[id])}
            className="w-full rounded-md border border-transparent px-3 py-2 text-left hover:border-line hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent"
          >
            <span className="block font-medium">{t.demos[id].name}</span>
            <span className="block text-sm text-ink-muted">{t.demos[id].description}</span>
            <span className="block text-xs text-ink-muted">
              {t.units.qubits(DEMOS[id].numQubits)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}
