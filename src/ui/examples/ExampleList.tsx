import { useMessages } from '../../state/settings'
import { DEMO_IDS, DEMOS, useWorkspace } from '../../state/workspace'

/** Example circuits as a radio group: one is always selected, arrow keys move the selection. */
export function ExampleList() {
  const t = useMessages()
  const demo = useWorkspace((s) => s.demo)
  const selectDemo = useWorkspace((s) => s.selectDemo)

  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="sr-only">{t.panels.examples}</legend>
      {DEMO_IDS.map((id) => (
        <label
          key={id}
          className="cursor-pointer rounded-md border border-transparent px-3 py-2 hover:border-line has-checked:border-accent has-checked:bg-accent/10 has-focus-visible:outline-2 has-focus-visible:outline-accent"
        >
          <input
            type="radio"
            name="demo"
            value={id}
            checked={demo === id}
            onChange={() => selectDemo(id)}
            className="sr-only"
          />
          <span className="block font-medium">{t.demos[id].name}</span>
          <span className="block text-sm text-ink-muted">{t.demos[id].description}</span>
          <span className="block text-xs text-ink-muted">
            {t.units.qubits(DEMOS[id].numQubits)}
          </span>
        </label>
      ))}
    </fieldset>
  )
}
