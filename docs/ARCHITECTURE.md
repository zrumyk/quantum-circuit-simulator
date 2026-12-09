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

| Level  | Zoom       | Shows                                                                   | Cost                      |
| ------ | ---------- | ----------------------------------------------------------------------- | ------------------------- |
| Far    | < 0.65     | whole circuit; per-qubit probability of 1 over time as a canvas heatmap | O(n) per step             |
| Middle | 0.65 – 1.5 | readable gates; a small P(1) bar after each column                      | O(n) per step             |
| Close  | ≥ 1.5      | a slot after each column with an inline Bloch sphere, entanglement arcs | grows with visible qubits |

Rendering cost depends on what is visible, not on circuit size, so the far level stays responsive
at 20 qubits. `src/state/view.ts` holds the zoom and the qubits and columns on screen;
`geometry(zoom)` in `src/ui/editor/geometry.ts` lays the circuit out, and only rows and columns
in view (± 2) are drawn at the middle and close levels. Zoom: Ctrl + wheel or a pinch around the
pointer, the −/+/100 %/Fit buttons, and the `+`, `-`, `0` keys.

**State panel.** It follows the visible qubits and the player's step. With every qubit visible it
shows the amplitudes (all of them up to 6 qubits, otherwise the 16 largest) as circles or bars,
coloured by phase on a cyclic OKLCH hue wheel with constant lightness (`phase-color.ts`); the
circle view also draws the phase as an arrow. Below come the Bloch spheres (2D minis for every
visible qubit, the chosen one in 3D), the correlations, a collapsible math panel (gate matrices,
the state as a ket, per-qubit numbers) and the shots panel.

**3D.** The large Bloch sphere uses three.js through React Three Fiber with
`frameloop="demand"`, so a frame is drawn only when the vector or the view changes. It is
lazy-loaded (a separate ~240 kB gzip chunk), turned by dragging or the arrow keys, and falls back
to the 2D picture without WebGL.

**Partial views are physically honest.** Qubits entangled with the rest of the register have no
state vector of their own. For any visible subset the engine computes the reduced density matrix,
then shows marginal probabilities, Bloch vectors (shorter than 1 when entangled) and pairwise
entanglement links, with a hint explaining why amplitudes are absent. Full amplitudes are shown
only when every qubit is visible and the register is small.

**Animation.** `src/state/animation.ts` plays a transition when the player moves one step
forward within the same run: the worker's `frames` request samples Uᵗ for the column, and the
frames drive the amplitude view, the Bloch spheres and the circuit's inline views within the
step time. A measuring column continues with three stages: the probabilities, the sampled outcome
and the collapse. Large registers sample fewer frames and skip the animation if the frames come
too late; edits never animate.

**Captions.** Each step gets a one-line caption derived from the operation and the change in state
(for example, entanglement appearing), rendered through i18n.

**Motion.** `prefers-reduced-motion` replaces animations with instant transitions.

## Concurrency

Simulation runs in a Web Worker (`src/worker/`) so the interface stays responsive. The protocol
is a small set of typed messages (`run`, `state`, `pairwise`, `frames`, `subset`, `shots`,
`cancel`); large arrays are passed as transferable `ArrayBuffer`s rather than copied.

- **Summaries, not snapshots.** A run returns, for the initial state and after every column, what
  the views need: P(1) per qubit, Bloch vectors, the most likely outcomes with their complex
  amplitudes (all of them up to 12 qubits, the top 256 above) and measurements. Full state vectors (16 MiB each at 20 qubits) are
  not sent per column.
- **On request.** `frames` samples one column's transition along the real path Uᵗ (Bloch vectors
  and the amplitudes of the likely basis states per frame) for animation; `subset` returns the
  joint marginal probabilities (up to 6 qubits) and pairwise mutual information of a set of
  qubits; `shots` runs the circuit many times and counts the measured outcomes. When no operation
  touches a qubit after its measurement, shots simulate once and sample the final state
  (`src/core/shots.ts`); otherwise every shot is simulated.
- **Stateless and deterministic.** Every request carries the circuit and the seed. The full state
  of a column, or its pairwise correlations, are recomputed on request; with the same seed the
  measurements come out the same.
- **Cancellation.** Long jobs yield to the event loop between columns every few milliseconds, so
  a newer `run` supersedes an older one and `cancel` stops a job.
- **React.** `useSimulation(circuit, seed)` in `src/state/` runs the circuit whenever it changes
  and keeps the previous result available while a run is busy.

## UI

- Layout: gate palette and examples on the left, the circuit on top, the state panel with the
  player below; panels can be resized (mouse or arrow keys on a separator) and the left panel
  collapses (`react-resizable-panels`).
- React 19 function components, Tailwind CSS v4 with design tokens defined in `src/index.css`
  (including one colour per gate family).
- Light and dark themes via `color-scheme` and `light-dark()` tokens, overridable with a class on
  `<html>`.
- **Settings and i18n.** User preferences (theme, language, captions) live in a small Zustand store
  persisted to `localStorage`; stored values are validated on load. An inline script in
  `index.html` applies the saved theme before the first paint. Translations are typed TypeScript
  dictionaries in `src/i18n/` (English defines the shape, so a missing Ukrainian key is a compile
  error) with plurals from `Intl.PluralRules`. The first-visit language follows the browser.

## Circuit editor

- **Document and history.** `src/state/editor.ts` holds the circuit, a 200-step undo/redo history
  of whole circuits (they are small immutable objects) and the keyboard cursor. The circuit is
  saved to `localStorage` in the public JSON format and validated like an untrusted file on load.
- **Edits are pure functions** in `src/state/circuit-edit.ts`: each takes a circuit and returns a
  new one, or `null` when the edit is impossible. Editor rules on top of the core model:
  operations in one column never overlap vertically (a control's connector never crosses another
  gate); a gate placed where its column has no room gets a new column there; empty columns at the
  end are trimmed. Random-edit tests check that every result stays valid.
- **Palette and drops.** `src/state/palette.ts` defines the palette items as template operations
  and `applyDrop`, the single function behind every drag: insert from the palette, move a whole
  operation, move a control dot or swap end within its column, or remove when dropped off the
  circuit. A separate "•" control item makes any gate controlled. Drag and drop uses
  `@dnd-kit/core`; while dragging, the drawing shows the circuit the drop would produce.
- **Rendering and accessibility.** The circuit is an SVG drawing with a `<table role="grid">` of
  cells on top. Each cell has a label such as "q1, step 2: X on q1, controlled by q0", is a drop
  target, and can be dragged when it holds part of an operation. Keyboard editing
  (`src/state/keyboard.ts`, a pure key → command mapping) covers everything dragging does:
  insert by shortcut or by clicking a palette gate, move with Alt+arrows, delete, insert or delete
  steps, edit angles. Edits are announced in a live region.
- **Live update.** Edits are debounced (120 ms) before a worker run; a newer run supersedes the
  previous one, and the state panel keeps the previous result, dimmed, until the new one arrives.
- **Player and captions.** `src/state/player.ts` tracks the shown step (it follows the last step
  while editing), playback and speed. `src/state/captions.ts` derives each step's caption from the
  operations in its column and the change between the summaries before and after it: measurement,
  entanglement appearing or disappearing (a Bloch vector shorter than 1), superposition, definite
  values, a phase-only change, or no change.

Libraries still to be chosen when their milestone starts: CodeMirror 6 for the code editor.

## Delivery

GitHub Actions runs lint, format check, typecheck, tests with coverage, and a production build on
every pull request. Every push to `main` deploys to GitHub Pages; release-please manages versions,
`CHANGELOG.md` and GitHub Releases.
