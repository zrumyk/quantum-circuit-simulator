# Roadmap

Each milestone ends with a release. Versions follow SemVer; before 1.0.0, every milestone is a
minor release.

Status: ✅ done · 🚧 in progress · ⏳ planned

## v0.0.x: Project foundation ✅

- Vite + React + TypeScript project, Tailwind CSS
- Quality gates: oxlint, Prettier, Vitest, commit hooks, Conventional Commits
- CI on every pull request, automatic deployment to GitHub Pages, automated releases

## v0.1.0: Simulation core and app shell ✅

- Complex arithmetic and a state-vector register stored in a typed array
- Gate set: I, X, Y, Z, H, S, S†, T, T†, √X, Rx(θ), Ry(θ), Rz(θ), Phase(φ), U(θ, φ, λ);
  controlled versions of any single-qubit gate, CNOT, CZ, SWAP, Toffoli
- Measurement in the computational basis, sampling with a seedable random generator
- Circuit model with JSON serialisation
- Fractional gate powers Uᵗ, so animations can pass through real intermediate states
- Reduced states of any qubit subset: marginal probabilities, Bloch vectors, entanglement measures
- Simulation in a Web Worker with a typed message protocol
- Test suite checking unitarity, norm preservation and known textbook results
- Engine benchmarks at 10, 15 and 20 qubits
- App shell: resizable layout (left panel, circuit on top, state panel below), light/dark theme
  switcher, English/Ukrainian language switcher
- Example circuits (superposition, interference, Bell, GHZ, measurement) simulated in the worker,
  with a read-only circuit drawing and a probability view; the left panel becomes the gate
  palette with the editor in v0.2.0

## v0.2.0: Circuit editor ✅

- Qubit wires on a time grid, grouped gate palette with tooltips, drag and drop
- Multi-qubit gates: a separate control that makes any gate controlled, plus CNOT, CZ, SWAP and
  Toffoli; gate parameters with an angle field that understands π (π/2, 3pi/4, 90°)
- Add and remove qubits (up to 20), insert and delete steps, clear, undo/redo, keyboard-only
  editing as an alternative to dragging, screen-reader labels and announcements
- Live update: the state is recomputed on every edit
- Player: play, pause, step forward and back, speed, timeline scrubber, current step highlighted
  on the circuit
- One-line caption for each step (can be turned off)
- Probability histogram of the current step
- The circuit is kept across visits

## v0.3.0: Visual zoom and animated state ✅

The heart of the product.

- Zoom on the circuit "like a map": far (whole circuit as a P(1) heatmap, works at 20 qubits),
  middle (gates with a P(1) bar after each column), close (Bloch spheres between the gates,
  entanglement arcs, full animations); Ctrl + wheel, pinch, buttons and keyboard
- Amplitude view as circles (fill = probability, arrow = phase) or bars, with a toggle
- Bloch spheres (3D up close), entanglement links between wires
- Honest partial views: a few entangled qubits show marginals and Bloch vectors, with a hint why
  they have no amplitudes of their own
- Animated transitions along each gate's real path; measurement collapse animation
- Repeated runs (shots) with an outcome histogram
- Math on demand: gate matrices, the state as a ket, exact numbers

## v0.4.0: Algorithm library ⏳

- Bell and GHZ states, superdense coding, quantum teleportation (mid-circuit measurement and
  classically controlled gates)
- Deutsch–Jozsa, Bernstein–Vazirani, Grover's search
- Quantum Fourier transform, phase estimation, Shor's algorithm for N = 15
- Each algorithm loads as an editable circuit with captions in both languages and visual cues
  for what makes it work (e.g. Grover's inversion about the mean)

## v0.5.0: Code and OpenQASM ⏳

- Text editor for circuits, synchronised both ways with the visual editor
- OpenQASM 2.0 import and export (and the matching subset of OpenQASM 3)

## v1.0.0: Polish ⏳

- Performance tuned for circuits of about 20 qubits
- Accessibility audit (WCAG 2.2 AA) and responsive layout
- Short interface tour and user guide

## Ideas beyond 1.0

- Noise models, decoherence and density-matrix simulation
- WebAssembly or WebGPU acceleration for 25+ qubits
- Shareable circuit links, PNG/SVG export
- Custom gate definitions
- End-to-end browser tests
