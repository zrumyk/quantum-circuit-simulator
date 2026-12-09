import { create } from 'zustand'
import type { Circuit } from '../core/circuit'
import { randomSeed } from '../core/random'

/**
 * Built-in example circuits. Until the editor exists (M2) they are what the app simulates; later
 * they become starting points.
 */
export const DEMO_IDS = ['superposition', 'interference', 'bell', 'ghz', 'measuredBell'] as const
export type DemoId = (typeof DEMO_IDS)[number]

const bellColumns: Circuit['columns'] = [
  [{ kind: 'gate', gate: 'H', target: 0 }],
  [{ kind: 'gate', gate: 'X', target: 1, controls: [0] }],
]

export const DEMOS: Readonly<Record<DemoId, Circuit>> = {
  superposition: { numQubits: 1, columns: [[{ kind: 'gate', gate: 'H', target: 0 }]] },
  interference: {
    numQubits: 1,
    columns: [
      [{ kind: 'gate', gate: 'H', target: 0 }],
      [{ kind: 'gate', gate: 'Z', target: 0 }],
      [{ kind: 'gate', gate: 'H', target: 0 }],
    ],
  },
  bell: { numQubits: 2, columns: bellColumns },
  ghz: {
    numQubits: 3,
    columns: [
      [{ kind: 'gate', gate: 'H', target: 0 }],
      [{ kind: 'gate', gate: 'X', target: 1, controls: [0] }],
      [{ kind: 'gate', gate: 'X', target: 2, controls: [1] }],
    ],
  },
  measuredBell: {
    numQubits: 2,
    columns: [
      ...bellColumns,
      [
        { kind: 'measure', target: 0 },
        { kind: 'measure', target: 1 },
      ],
    ],
  },
}

export function hasMeasurements(circuit: Circuit): boolean {
  return circuit.columns.some((column) => column.some((op) => op.kind === 'measure'))
}

interface WorkspaceStore {
  readonly demo: DemoId
  /** Seed for measurement randomness; a new one gives new random outcomes. */
  readonly seed: number
  selectDemo(demo: DemoId): void
  measureAgain(): void
}

/** What is currently on the canvas. Not persisted: every visit starts from the first example. */
export const useWorkspace = create<WorkspaceStore>()((set) => ({
  demo: 'bell',
  seed: randomSeed(),
  selectDemo: (demo) => set({ demo }),
  measureAgain: () => set({ seed: randomSeed() }),
}))
