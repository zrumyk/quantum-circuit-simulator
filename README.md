# Quantum Circuit Simulator

An interactive quantum computer simulator that runs entirely in the browser. Build circuits by
dragging gates onto qubit wires, step through them, and watch the quantum state evolve, from
probability histograms and amplitude phases to Bloch spheres. A library of classic algorithms is
included, and circuits can be written as OpenQASM.

**Live demo:** https://zrumyk.github.io/quantum-circuit-simulator/

> **Status:** early development. See the [roadmap](docs/ROADMAP.md) for what is planned and
> what already works.

## Features (planned)

- **Circuit editor:** drag-and-drop gates, multi-qubit and parameterised gates, undo/redo,
  step-by-step execution, full keyboard support.
- **State visualizations:** measurement probabilities, amplitudes and phases, per-qubit Bloch
  spheres, entanglement indicators, sampled measurement results.
- **Algorithm library:** Bell and GHZ states, teleportation, superdense coding, Deutsch–Jozsa,
  Bernstein–Vazirani, Grover's search, the quantum Fourier transform, phase estimation and
  Shor's algorithm for small numbers, each with an explanation.
- **Code view:** a text editor synchronised with the visual editor, OpenQASM import and export.
- **Interface in English and Ukrainian,** light and dark themes.

## How it works

The simulation engine is written from scratch in TypeScript, with no quantum computing libraries.
An _n_-qubit register is stored as a state vector of 2ⁿ complex amplitudes, gates are applied as
small unitary updates to that vector, and measurement samples outcomes according to the Born rule.
The engine runs in a Web Worker, so circuits of up to about 20 qubits simulate without freezing
the interface. Details are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Tech stack

React 19 · TypeScript 7 · Vite 8 · Tailwind CSS 4 · Vitest · oxlint · Prettier · GitHub Actions ·
GitHub Pages

## Getting started

Requirements: Node.js 24 or newer.

```bash
npm install
npm run dev        # start the dev server
npm run check      # lint, format check, typecheck, tests and production build
```

Other scripts: `npm test`, `npm run test:watch`, `npm run coverage`, `npm run lint:fix`,
`npm run format`, `npm run build`, `npm run preview`.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the branch, commit and release conventions.

## Built with AI assistance

This project is developed together with [Claude Code](https://claude.com/claude-code), an AI coding
agent. Commits and pull requests it co-authored are marked as such.

## License

[MIT](LICENSE) © 2026 zrumyk
