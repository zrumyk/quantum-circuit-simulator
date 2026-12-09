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
  units: {
    qubits: (count: number) => plural('en', count, { one: '# qubit', other: '# qubits' }),
  },
}
