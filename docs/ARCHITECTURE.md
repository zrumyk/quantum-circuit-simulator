# Architecture

> This document describes the intended design. Sections are updated as each milestone lands.

## Layers

```
src/
├─ core/         Simulation engine: pure TypeScript, no React/DOM/browser APIs
├─ worker/       Web Worker entry and the typed message protocol around core/
├─ qasm/         OpenQASM parser and serializer (v0.5)
├─ algorithms/   Algorithm presets: circuits plus explanations (v0.4)
├─ state/        Application state: circuit document, selection, undo/redo history
├─ i18n/         Translations (en, uk)
├─ ui/           React components: editor, visualizations, layout
└─ test/         Shared test setup and helpers
```

Dependencies point downwards only: `ui → state → worker → core`. `core` depends on nothing, which
keeps it testable in isolation and reusable outside the app.

## Simulation engine

**State representation.** An _n_-qubit register is a state vector of 2ⁿ complex amplitudes stored
in a single `Float64Array` of length 2ⁿ⁺¹ with interleaved real and imaginary parts. At 20 qubits
this is 16 MiB per vector.

**Qubit ordering.** Little-endian: qubit 0 is the least significant bit of the basis-state index,
the same convention as Qiskit. The UI draws qubit 0 as the top wire, and labels basis states
`|qₙ₋₁ … q₁ q₀⟩`.

**Applying gates.** A single-qubit gate on qubit _t_ updates every pair of amplitudes whose indices
differ only in bit _t_, in place, without building a 2ⁿ × 2ⁿ matrix. Controlled gates skip pairs
whose control bits are not all set. The cost is O(2ⁿ) per gate.

**Measurement.** Probabilities follow the Born rule. Measuring a qubit samples an outcome,
collapses the state and renormalises. Sampling uses a seedable PRNG, so tests and shared results
are reproducible.

**Correctness.** Tests compare the optimised engine against a slow, obviously correct reference
implementation that builds full matrices with Kronecker products, for small _n_. They also check
gate unitarity, norm preservation, and known textbook states such as Bell, GHZ and QFT outputs.

## Concurrency

Simulation runs in a Web Worker so the interface stays responsive. The main thread sends a
serialised circuit; the worker returns state snapshots per step. Large buffers are passed as
transferable `ArrayBuffer`s rather than copied.

## UI

- React 19 function components, Tailwind CSS v4 with design tokens defined in `src/index.css`.
- Light and dark themes via `color-scheme` and `light-dark()` tokens, overridable with a class on
  `<html>`.
- Every drag-and-drop action has a keyboard alternative.

Candidate libraries, chosen when the milestone that needs them starts: an application state store
(e.g. Zustand), a drag-and-drop toolkit (e.g. dnd-kit), React Three Fiber for Bloch spheres,
CodeMirror 6 for the code editor, and an i18n library.

## Delivery

GitHub Actions runs lint, format check, typecheck, tests with coverage, and a production build on
every pull request. Every push to `main` deploys to GitHub Pages; release-please manages versions,
`CHANGELOG.md` and GitHub Releases.
