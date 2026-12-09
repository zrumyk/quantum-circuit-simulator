import { create } from 'zustand'
import type { Circuit } from '../core/circuit'
import { randomSeed } from '../core/random'

/** Built-in example circuits: starting points loaded into the editor. */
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
  /** Seed for measurement randomness; a new one gives new random outcomes. */
  readonly seed: number
  measureAgain(): void
}

/** Run settings shared by the views. Not persisted. */
export const useWorkspace = create<WorkspaceStore>()((set) => ({
  seed: randomSeed(),
  measureAgain: () => set({ seed: randomSeed() }),
}))
