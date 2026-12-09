# Roadmap

Each milestone ends with a release. Versions follow SemVer; before 1.0.0, every milestone is a
minor release.

Status: ✅ done · 🚧 in progress · ⏳ planned

## v0.0.x: Project foundation ✅

- Vite + React + TypeScript project, Tailwind CSS
- Quality gates: oxlint, Prettier, Vitest, commit hooks, Conventional Commits
- CI on every pull request, automatic deployment to GitHub Pages, automated releases

## v0.1.0: Simulation core and app shell ⏳

- Complex arithmetic and a state-vector register stored in a typed array
- Gate set: I, X, Y, Z, H, S, S†, T, T†, √X, Rx(θ), Ry(θ), Rz(θ), Phase(φ), U(θ, φ, λ);
  controlled versions of any single-qubit gate, CNOT, CZ, SWAP, Toffoli
- Measurement in the computational basis, sampling with a seedable random generator
- Circuit model with JSON serialisation
- Simulation in a Web Worker with a typed message protocol
- Test suite checking unitarity, norm preservation and known textbook results
- App shell: layout, light/dark theme switcher, English/Ukrainian language switcher

## v0.2.0: Circuit editor ⏳

- Qubit wires on a time grid, gate palette, drag and drop
- Multi-qubit gates (controls and targets), gate parameters
- Add and remove qubits, undo/redo, keyboard-only editing as an alternative to dragging
- Step-by-step execution with a timeline scrubber

## v0.3.0: State visualizations ⏳

- Probability histogram of measurement outcomes
- Amplitude and phase view of the state vector
- Per-qubit Bloch spheres (3D)
- Entanglement indicator per qubit
- Repeated runs (shots) with an outcome histogram

## v0.4.0: Algorithm library ⏳

- Bell and GHZ states, superdense coding, quantum teleportation (mid-circuit measurement and
  classically controlled gates)
- Deutsch–Jozsa, Bernstein–Vazirani, Grover's search
- Quantum Fourier transform, phase estimation, Shor's algorithm for N = 15
- Each algorithm loads as an editable circuit with a step-by-step explanation in both languages

## v0.5.0: Code and OpenQASM ⏳

- Text editor for circuits, synchronised both ways with the visual editor
- OpenQASM 2.0 import and export (and the matching subset of OpenQASM 3)

## v1.0.0: Polish ⏳

- Performance tuned for circuits of about 20 qubits
- Accessibility audit (WCAG 2.2 AA) and responsive layout
- Onboarding tour and user guide

## Ideas beyond 1.0

- Noise models, decoherence and density-matrix simulation
- WebAssembly or WebGPU acceleration for 25+ qubits
- Shareable circuit links, PNG/SVG export
- Custom gate definitions
- End-to-end browser tests
