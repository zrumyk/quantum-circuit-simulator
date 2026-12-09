import { plural } from './format'

/**
 * English messages. This object defines the shape every other language must match: a missing
 * or extra key in another dictionary is a type error.
 */
export const en = {
  app: {
    title: 'Quantum Circuit Simulator',
    tagline: 'See how a quantum computer works, step by step.',
  },
  settings: {
    theme: {
      label: 'Theme',
      system: 'System',
      light: 'Light',
      dark: 'Dark',
    },
    language: {
      label: 'Language',
    },
  },
  panels: {
    examples: 'Examples',
    circuit: 'Circuit',
    state: 'State',
    collapse: (panel: string) => `Hide ${panel.toLowerCase()}`,
    expand: (panel: string) => `Show ${panel.toLowerCase()}`,
  },
  demos: {
    superposition: {
      name: 'Superposition',
      description: 'H puts one qubit into an equal superposition of 0 and 1.',
    },
    interference: {
      name: 'Interference',
      description: 'H, Z, H: the two paths interfere, and the qubit ends in 1 with certainty.',
    },
    bell: {
      name: 'Bell pair',
      description: 'H and CNOT entangle two qubits: only 00 and 11 can occur.',
    },
    ghz: {
      name: 'GHZ state',
      description: 'Three entangled qubits: all 0 or all 1.',
    },
    measuredBell: {
      name: 'Measuring a Bell pair',
      description: 'Both results are random but always agree.',
    },
  },
  circuit: {
    label: (qubits: number, steps: number) =>
      `Circuit with ${plural('en', qubits, { one: '# qubit', other: '# qubits' })} and ${plural('en', steps, { one: '# step', other: '# steps' })}`,
    step: (index: number) => `Step ${index}`,
    gate: (gate: string, target: string) => `${gate} on ${target}`,
    controlled: (operation: string, controls: string) => `${operation}, controlled by ${controls}`,
    swap: (a: string, b: string) => `Swap ${a} and ${b}`,
    measure: (target: string) => `Measure ${target}`,
    and: ' and ',
  },
  state: {
    probabilities: 'Probabilities',
    outcome: 'Outcome',
    probability: 'Probability',
    running: 'Simulating…',
    error: (message: string) => `Simulation failed: ${message}`,
    summary: (qubits: number, milliseconds: string) =>
      `${plural('en', qubits, { one: '# qubit', other: '# qubits' })} · simulated in ${milliseconds} ms`,
    measured: 'Measured',
    measureAgain: 'Measure again',
    collapsedNote: 'After measurement the state has collapsed to the measured outcome.',
  },
  units: {
    qubits: (count: number) => plural('en', count, { one: '# qubit', other: '# qubits' }),
  },
}
