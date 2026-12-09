import { type ReactNode, useId, useState } from 'react'
import { Group, Panel, Separator, usePanelRef } from 'react-resizable-panels'
import { useMessages } from '../../state/settings'
import { useSimulation } from '../../state/use-simulation'
import { DEMOS, useWorkspace } from '../../state/workspace'
import { CircuitView } from '../circuit/CircuitView'
import { ExampleList } from '../examples/ExampleList'
import { StatePanel } from '../state/StatePanel'

const separatorBase =
  'bg-line transition-colors hover:bg-accent data-[separator=active]:bg-accent focus-visible:bg-accent focus-visible:outline-none'

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="flex h-full flex-col overflow-auto bg-surface">
      <h2
        id={id}
        className="sticky top-0 z-10 border-b border-line bg-panel px-4 py-1.5 text-sm font-semibold text-ink-muted"
      >
        {title}
      </h2>
      <div className="flex-1 p-4">{children}</div>
    </section>
  )
}

/**
 * Main layout: examples (later the gate palette) on the left, the circuit on top and the state
 * below. Panels are resizable with the mouse or the keyboard (focus a separator, use arrow keys);
 * the left panel collapses.
 */
export function AppShell() {
  const t = useMessages()
  const demo = useWorkspace((s) => s.demo)
  const seed = useWorkspace((s) => s.seed)
  const circuit = DEMOS[demo]
  const status = useSimulation(circuit, seed)

  const examplesRef = usePanelRef()
  const [examplesCollapsed, setExamplesCollapsed] = useState(false)
  const examplesId = useId()

  const toggleExamples = () => {
    const panel = examplesRef.current
    if (!panel) return
    if (panel.isCollapsed()) panel.expand()
    else panel.collapse()
  }

  return (
    <Group orientation="horizontal" className="min-h-0 flex-1">
      <Panel
        id="examples"
        panelRef={examplesRef}
        defaultSize="24%"
        minSize="200px"
        collapsible
        collapsedSize="44px"
        onResize={() => setExamplesCollapsed(examplesRef.current?.isCollapsed() ?? false)}
      >
        <div className="flex h-full flex-col bg-panel">
          <div className="flex items-center justify-between border-b border-line px-2 py-1.5">
            {!examplesCollapsed && (
              <h2 className="px-2 text-sm font-semibold text-ink-muted">{t.panels.examples}</h2>
            )}
            <button
              type="button"
              onClick={toggleExamples}
              aria-expanded={!examplesCollapsed}
              aria-controls={examplesId}
              aria-label={
                examplesCollapsed
                  ? t.panels.expand(t.panels.examples)
                  : t.panels.collapse(t.panels.examples)
              }
              title={
                examplesCollapsed
                  ? t.panels.expand(t.panels.examples)
                  : t.panels.collapse(t.panels.examples)
              }
              className="rounded p-1 text-ink-muted hover:bg-line focus-visible:outline-2 focus-visible:outline-accent"
            >
              <svg viewBox="0 0 16 16" width={16} height={16} aria-hidden="true">
                <path
                  d={examplesCollapsed ? 'M6 3l5 5-5 5' : 'M10 3L5 8l5 5'}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.8}
                />
              </svg>
            </button>
          </div>
          <div id={examplesId} hidden={examplesCollapsed} className="flex-1 overflow-auto p-2">
            <ExampleList />
          </div>
        </div>
      </Panel>
      <Separator className={`w-1 ${separatorBase}`} />
      <Panel id="main" minSize="40%">
        <Group orientation="vertical">
          <Panel id="circuit" defaultSize="45%" minSize="20%">
            <Section title={t.panels.circuit}>
              <CircuitView circuit={circuit} />
            </Section>
          </Panel>
          <Separator className={`h-1 ${separatorBase}`} />
          <Panel id="state" minSize="20%">
            <Section title={t.panels.state}>
              <StatePanel circuit={circuit} status={status} />
            </Section>
          </Panel>
        </Group>
      </Panel>
    </Group>
  )
}
