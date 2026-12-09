# Quantum Circuit Simulator

**See a quantum computer work.** An interactive, visual quantum computer simulator that runs
entirely in the browser. Build a circuit, press play, and watch what every gate does to the
quantum state: amplitudes interfere, phases rotate, qubits become entangled, measurements
collapse the state. Classic quantum algorithms are included, so you can watch them run step by
step.

**Live demo:** https://zrumyk.github.io/quantum-circuit-simulator/

> **Status:** v0.2.0. Build circuits with the editor (drag and drop or keyboard), watch the state
> update live, and play through the steps with a one-line caption for each. Visual zoom, Bloch
> spheres and animated transitions come next. See the [roadmap](docs/ROADMAP.md).

## Features (planned)

- **Zoom like a map:** from far away, the whole circuit and how the state evolves across it,
  even at 20 qubits. Up close, the state appears inside the circuit: Bloch spheres between gates,
  links between entangled qubits, and full animations.
- **Animated execution:** every gate animates along its real path, so the in-between frames are
  genuine quantum states. The state updates live as you edit, and a player lets you play, pause,
  step and scrub through time. A one-line caption explains each step.
- **State views:** amplitudes as circles (fill = probability, arrow = phase) or as bars, Bloch
  spheres, entanglement links, measurement results from repeated runs.
- **Physically honest:** zoom in on a few qubits that are entangled with the rest, and you see what
  physics allows (their probabilities, shortened Bloch vectors, who they are entangled with), not
  amplitudes they do not have.
- **Circuit editor:** drag-and-drop gates, multi-qubit and parameterised gates, undo/redo, full
  keyboard support.
- **Algorithm library:** Bell and GHZ states, teleportation, superdense coding, Deutsch–Jozsa,
  Bernstein–Vazirani, Grover's search, the quantum Fourier transform, phase estimation and Shor's
  algorithm for small numbers, each with visual cues for what makes it work.
- **Math on demand:** intuitive pictures by default; gate matrices, kets and numbers one click
  away.
- **Code view:** a text editor synchronised with the visual editor, OpenQASM import and export.
- **Interface in English and Ukrainian,** light and dark themes.

Not a course: there are no lessons. It works well as a companion when studying quantum computing.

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

Other scripts: `npm test`, `npm run test:watch`, `npm run coverage`, `npm run bench`, `npm run lint:fix`,
`npm run format`, `npm run build`, `npm run preview`.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the branch, commit and release conventions.

## Built with AI assistance

This project is developed together with [Claude Code](https://claude.com/claude-code), an AI coding
agent. Commits and pull requests it co-authored are marked as such.

## License

[MIT](LICENSE) © 2026 zrumyk
