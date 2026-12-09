import { type ReactNode, useId, useMemo, useState } from 'react'
import { Group, Panel, Separator, usePanelRef } from 'react-resizable-panels'
import { useMessages } from '../../state/settings'
import { useEditor } from '../../state/editor'
import { useDebounced } from '../../state/use-debounced'
import { type SimulationStatus, useSimulation } from '../../state/use-simulation'
import { useWorkspace } from '../../state/workspace'
import { currentStep, usePlayer } from '../../state/player'
import { useSubset } from '../../state/use-subset'
import { useStepAnimation } from '../../state/animation'
import { useView, visibleQubitList } from '../../state/view'
import { CircuitPanel } from '../editor/CircuitPanel'
import { EditorDnd } from '../editor/EditorDnd'
import { GatePalette } from '../editor/GatePalette'
import { ExampleList } from '../examples/ExampleList'
import { StatePanel } from '../state/StatePanel'

/** Pause after the last edit before re-simulating. */
const LIVE_UPDATE_DELAY_MS = 120

const separatorBase =
  'bg-line transition-colors hover:bg-accent data-[separator=active]:bg-accent focus-visible:bg-accent focus-visible:outline-none'

function Section({
  title,
  children,
  fill = false,
}: {
  title: string
  children: ReactNode
  /** The content fills the section and scrolls by itself. */
  fill?: boolean
}) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="flex h-full flex-col overflow-auto bg-surface">
      <h2
        id={id}
        className="sticky top-0 z-10 border-b border-line bg-panel px-4 py-1.5 text-sm font-semibold text-ink-muted"
      >
        {title}
      </h2>
      <div className={fill ? 'min-h-0 flex-1 p-4' : 'flex-1 p-4'}>{children}</div>
    </section>
  )
}

/**
 * Main layout: the gate palette and examples on the left, the circuit editor on top and the state
 * below. Panels are resizable with the mouse or the keyboard (focus a separator, use arrow keys);
 * the left panel collapses.
 */
export function AppShell() {
  const t = useMessages()
  const edited = useEditor((s) => s.circuit)
  const seed = useWorkspace((s) => s.seed)
  // Live update: every edit re-simulates once editing pauses briefly; a newer run supersedes an
  // older one in the worker.
  const circuit = useDebounced(edited, LIVE_UPDATE_DELAY_MS)
  const simulated = useSimulation(circuit, seed)
  const status: SimulationStatus =
    edited !== circuit && simulated.status === 'done'
      ? { status: 'running', previous: simulated.result }
      : simulated

  // Marginals and correlations of the qubits on screen, at the step shown.
  const result =
    status.status === 'done'
      ? status.result
      : status.status === 'running'
        ? status.previous
        : undefined
  const total = result?.columns.length ?? 1
  const step = usePlayer((s) => currentStep(s, total))
  const visibleRange = useView((s) => s.visibleQubits)
  const visible = useMemo(
    () => visibleQubitList(visibleRange, circuit.numQubits),
    [visibleRange, circuit.numQubits],
  )
  const subset = useSubset(circuit, seed, result, step, visible)
  useStepAnimation(circuit, seed, result)

  const sideRef = usePanelRef()
  const [sideCollapsed, setSideCollapsed] = useState(false)
  const sideId = useId()

  const toggleSide = () => {
    const panel = sideRef.current
    if (!panel) return
    if (panel.isCollapsed()) panel.expand()
    else panel.collapse()
  }

  return (
    <EditorDnd>
      <Group orientation="horizontal" className="min-h-0 flex-1">
        <Panel
          id="side"
          panelRef={sideRef}
          defaultSize="24%"
          minSize="200px"
          collapsible
          collapsedSize="44px"
          onResize={() => setSideCollapsed(sideRef.current?.isCollapsed() ?? false)}
        >
          <div className="flex h-full flex-col bg-panel">
            <div className="flex items-center justify-between border-b border-line px-2 py-1.5">
              {!sideCollapsed && (
                <h2 className="px-2 text-sm font-semibold text-ink-muted">{t.panels.gates}</h2>
              )}
              <button
                type="button"
                onClick={toggleSide}
                aria-expanded={!sideCollapsed}
                aria-controls={sideId}
                aria-label={
                  sideCollapsed
                    ? t.panels.expand(t.panels.gates)
                    : t.panels.collapse(t.panels.gates)
                }
                title={
                  sideCollapsed
                    ? t.panels.expand(t.panels.gates)
                    : t.panels.collapse(t.panels.gates)
                }
                className="rounded p-1 text-ink-muted hover:bg-line focus-visible:outline-2 focus-visible:outline-accent"
              >
                <svg viewBox="0 0 16 16" width={16} height={16} aria-hidden="true">
                  <path
                    d={sideCollapsed ? 'M6 3l5 5-5 5' : 'M10 3L5 8l5 5'}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.8}
                  />
                </svg>
              </button>
            </div>
            <div id={sideId} hidden={sideCollapsed} className="flex-1 overflow-auto p-3">
              <GatePalette />
              <h2 className="mt-5 mb-1 text-sm font-semibold text-ink-muted">
                {t.panels.examples}
              </h2>
              <ExampleList />
            </div>
          </div>
        </Panel>
        <Separator className={`w-1 ${separatorBase}`} />
        <Panel id="main" minSize="40%">
          <Group orientation="vertical">
            <Panel id="circuit" defaultSize="45%" minSize="20%">
              <Section title={t.panels.circuit} fill>
                <CircuitPanel status={status} subset={subset.subset} />
              </Section>
            </Panel>
            <Separator className={`h-1 ${separatorBase}`} />
            <Panel id="state" minSize="20%">
              <Section title={t.panels.state}>
                <StatePanel circuit={circuit} status={status} subset={subset} />
              </Section>
            </Panel>
          </Group>
        </Panel>
      </Group>
    </EditorDnd>
  )
}
