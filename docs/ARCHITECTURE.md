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

## Performance

`npm run bench` measures the engine (`bench/simulator.bench.ts`). Mean times in milliseconds,
measured on an AMD Ryzen 5 5600H with Node 24.

| Operation                                    | 10 qubits | 15 qubits | 20 qubits |
| -------------------------------------------- | --------: | --------: | --------: |
| One gate (H)                                 |     0.003 |     0.095 |       3.2 |
| One controlled gate (CNOT)                   |     0.002 |     0.066 |       2.0 |
| One gate raised to t = 0.5 (animation frame) |     0.003 |     0.096 |       3.2 |
| Bloch vectors of all qubits                  |     0.012 |      0.63 |        31 |
| Column summary sent by the worker            |      0.23 |      0.90 |        35 |
| 20-column circuit, 15 gates per qubit        |      0.64 |      18.6 |       895 |
| Pairwise mutual information, all pairs       |       1.2 |      12.7 |       659 |

Consequences for the interface:

- Up to about 15 qubits a whole circuit is simulated within one frame, so live updates are
  instant.
- At 20 qubits a gate costs about 3 ms, so one animation frame of a column fits in a 60 Hz frame
  budget, but a full run takes about a second. The worker keeps the interface responsive, and a
  newer run cancels the older one.
- Pairwise correlations are computed only on request (for example for the visible qubits at the
  close zoom level), never on every frame.

## Visualization model

Visualization is the purpose of the product; the engine exists to feed it.

**Summaries per step.** A run returns a summary of the state after every circuit column, so the
player, the timeline and the zoomed views can show any moment without re-simulating. The full
state of one column is recomputed on request (see Concurrency).

**Animating along the real path.** A gate _U_ is animated as _U_ᵗ for _t_ from 0 to 1, computed
from its eigendecomposition. Every frame is therefore a genuine quantum state: a Hadamard turns
the Bloch vector along the actual rotation, and amplitudes flow between basis states the way the
gate moves them. Linear interpolation between snapshots is never used, because its in-between
frames are not valid states.

**Levels of detail ("zoom like a map").** The circuit canvas has continuous zoom with three detail
levels:

| Level  | Shows                                                                                             | Cost                      |
| ------ | ------------------------------------------------------------------------------------------------- | ------------------------- |
| Far    | whole circuit; per-qubit probability of 1 over time as a heatmap                                  | O(n) per step             |
| Middle | readable gates; small per-qubit indicators after each column                                      | O(n) per step             |
| Close  | inline Bloch spheres, entanglement links, animated transitions, amplitudes for the visible qubits | grows with visible qubits |

Rendering cost depends on what is visible, not on circuit size, so the far level stays responsive
at 20 qubits.

**Partial views are physically honest.** Qubits entangled with the rest of the register have no
state vector of their own. For any visible subset the engine computes the reduced density matrix,
then shows marginal probabilities, Bloch vectors (shorter than 1 when entangled) and pairwise
entanglement links, with a hint explaining why amplitudes are absent. Full amplitudes are shown
only when every qubit is visible and the register is small.

**Captions.** Each step gets a one-line caption derived from the operation and the change in state
(for example, entanglement appearing), rendered through i18n.

**Motion.** `prefers-reduced-motion` replaces animations with instant transitions.

## Concurrency

Simulation runs in a Web Worker (`src/worker/`) so the interface stays responsive. The protocol
is a small set of typed messages (`run`, `state`, `pairwise`, `cancel`); large arrays are passed
as transferable `ArrayBuffer`s rather than copied.

- **Summaries, not snapshots.** A run returns, for the initial state and after every column, what
  the views need: P(1) per qubit, Bloch vectors, the most likely outcomes (all of them up to 12
  qubits, the top 256 above) and measurements. Full state vectors (16 MiB each at 20 qubits) are
  not sent per column.
- **Stateless and deterministic.** Every request carries the circuit and the seed. The full state
  of a column, or its pairwise correlations, are recomputed on request; with the same seed the
  measurements come out the same.
- **Cancellation.** Long jobs yield to the event loop between columns every few milliseconds, so
  a newer `run` supersedes an older one and `cancel` stops a job.
- **React.** `useSimulation(circuit, seed)` in `src/state/` runs the circuit whenever it changes
  and keeps the previous result available while a run is busy.

## UI

- Layout: gate palette on the left, the circuit on top, the state panel with the player below;
  panels can be resized (mouse or arrow keys on a separator) and the left panel collapses
  (`react-resizable-panels`). Until the editor lands, the left panel lists example circuits and the
  circuit view is a read-only SVG drawing with a step list for screen readers.
- The state updates live on every edit (debounced; superseded worker runs are cancelled).
- React 19 function components, Tailwind CSS v4 with design tokens defined in `src/index.css`.
- Light and dark themes via `color-scheme` and `light-dark()` tokens, overridable with a class on
  `<html>`.
- Every drag-and-drop action has a keyboard alternative.

- **Settings and i18n.** User preferences (theme, language) live in a small Zustand store
  persisted to `localStorage`; stored values are validated on load. An inline script in
  `index.html` applies the saved theme before the first paint. Translations are typed TypeScript
  dictionaries in `src/i18n/` (English defines the shape, so a missing Ukrainian key is a compile
  error) with plurals from `Intl.PluralRules`. The first-visit language follows the browser.

Libraries still to be chosen when their milestone starts: a drag-and-drop toolkit (e.g. dnd-kit),
React Three Fiber for Bloch spheres and CodeMirror 6 for the code editor.

## Delivery

GitHub Actions runs lint, format check, typecheck, tests with coverage, and a production build on
every pull request. Every push to `main` deploys to GitHub Pages; release-please manages versions,
`CHANGELOG.md` and GitHub Releases.
