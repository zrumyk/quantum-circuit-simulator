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
    gates: 'Gates',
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
    initialState: 'Initial state',
    afterStep: (step: number) => `After step ${step}`,
    topOutcomes: (shown: number, total: number) =>
      `The ${shown} most likely of ${total} outcomes are shown.`,
    truncated: 'Only the most likely outcomes of this large register are listed.',
    measured: 'Measured',
    measureAgain: 'Measure again',
    collapsedNote: 'After measurement the state has collapsed to the measured outcome.',
  },
  palette: {
    title: 'Gates',
    hint: 'Drag a gate onto the circuit, or select a cell and click a gate.',
    groups: {
      basic: 'Basic',
      phase: 'Phase',
      rotation: 'Rotations',
      multi: 'Multi-qubit',
      measurement: 'Measurement',
    },
    shortcut: (key: string) => `Key: ${key}`,
    removeHint: 'Drop here to remove',
  },
  gates: {
    I: { name: 'Identity', description: 'Does nothing.' },
    H: {
      name: 'Hadamard',
      description: 'Turns |0⟩ and |1⟩ into equal superpositions; applied twice it undoes itself.',
    },
    X: { name: 'Pauli X (NOT)', description: 'Swaps |0⟩ and |1⟩: a half turn about the X axis.' },
    Y: {
      name: 'Pauli Y',
      description: 'Flips the bit and the phase: a half turn about the Y axis.',
    },
    Z: { name: 'Pauli Z', description: 'Flips the sign of |1⟩: a half turn about the Z axis.' },
    SX: { name: '√X', description: 'Square root of NOT: a quarter turn about the X axis.' },
    SXdg: { name: '√X†', description: 'The inverse of √X.' },
    S: { name: 'S', description: 'Multiplies |1⟩ by i: a quarter turn about the Z axis.' },
    Sdg: { name: 'S†', description: 'The inverse of S: multiplies |1⟩ by −i.' },
    T: { name: 'T', description: 'Multiplies |1⟩ by e^(iπ/4): an eighth turn about the Z axis.' },
    Tdg: { name: 'T†', description: 'The inverse of T.' },
    RX: { name: 'Rx(θ)', description: 'Rotates the qubit by θ about the X axis.' },
    RY: { name: 'Ry(θ)', description: 'Rotates the qubit by θ about the Y axis.' },
    RZ: { name: 'Rz(θ)', description: 'Rotates the qubit by θ about the Z axis.' },
    P: { name: 'Phase P(φ)', description: 'Multiplies |1⟩ by e^(iφ).' },
    U: { name: 'U(θ, φ, λ)', description: 'Any single-qubit gate, given by three angles.' },
    control: {
      name: 'Control',
      description:
        'Drop it into a column with a gate: the gate then acts only when this qubit is 1.',
    },
    cnot: { name: 'CNOT', description: 'Flips the target qubit when the control qubit is 1.' },
    cz: { name: 'CZ', description: 'Flips the sign when both qubits are 1.' },
    swap: { name: 'SWAP', description: 'Exchanges the states of two qubits.' },
    toffoli: { name: 'Toffoli (CCX)', description: 'Flips the target when both controls are 1.' },
    measure: {
      name: 'Measurement',
      description: 'Reads the qubit as 0 or 1; its state collapses to the result.',
    },
  },
  editor: {
    grid: 'Circuit editor',
    cell: (qubit: string, step: number, content: string) => `${qubit}, step ${step}: ${content}`,
    empty: 'empty',
    crossedBy: (operation: string) => `crossed by ${operation}`,
    cannotPlace: 'Cannot place here',
    position: (qubit: string, step: number) => `${qubit}, step ${step}`,
    announce: {
      picked: (item: string) => `Picked up ${item}.`,
      over: (position: string) => `Over ${position}.`,
      overRemove: 'Over the palette: release to remove.',
      placed: (item: string, position: string) => `${item} placed at ${position}.`,
      removed: (item: string) => `${item} removed.`,
      notPlaced: (item: string) => `${item} could not be placed there.`,
      moved: (item: string, position: string) => `${item} moved to ${position}.`,
      notPossible: 'Not possible here.',
      cancelled: 'Drag cancelled.',
    },
    toolbar: {
      label: 'Circuit tools',
      undo: 'Undo',
      redo: 'Redo',
      addQubit: 'Add qubit',
      removeQubit: (qubit: string) => `Remove ${qubit}`,
      insertStep: 'Insert step',
      deleteStep: 'Delete step',
      clear: 'Clear circuit',
      shortcut: (keys: string) => `(${keys})`,
    },
    inspector: {
      label: 'Selected gate',
      none: 'Select a gate on the circuit to change it.',
      emptyCell: (position: string) => `${position} is empty.`,
      params: { theta: 'θ', phi: 'φ', lambda: 'λ' },
      angleHelp: 'Angle in radians: π/2, 3pi/4, 0.5 or 90°',
      invalidAngle: 'Not an angle. Try π/2, 0.5 or 90°.',
      presets: (param: string) => `Quick values for ${param}`,
      negate: 'Negate',
      removeGate: 'Remove gate',
      removeControl: (qubit: string) => `Remove control on ${qubit}`,
    },
    keys: {
      title: 'Keyboard shortcuts',
      items: [
        ['Arrow keys', 'select a cell'],
        ['H, X, Y, Z, S, T, …', 'insert a gate (see the palette tooltips)'],
        ['Enter', 'edit the angle of the selected gate'],
        ['Delete', 'remove the gate or control'],
        ['Alt + arrow keys', 'move the gate'],
        ['Insert / Shift + Delete', 'insert or delete a step'],
        ['Ctrl + Z / Ctrl + Y', 'undo / redo'],
        ['+ / − / 0', 'zoom in / out / fit (or Ctrl + wheel, pinch)'],
      ],
    },
    instructions:
      'Arrow keys move between cells. Press a gate key, or click a gate in the palette, to insert it at the selected cell.',
  },
  player: {
    label: 'Player',
    play: 'Play',
    pause: 'Pause',
    back: 'Step back',
    forward: 'Step forward',
    speed: 'Speed',
    timeline: 'Step',
    position: (step: number, total: number) =>
      step === 0 ? `Start (of ${total} steps)` : `Step ${step} of ${total}`,
    keys: 'Keys: K play/pause, J and L step back and forward',
    captions: 'Captions',
  },
  caption: {
    initial: 'Start: every qubit is |0⟩.',
    empty: 'Nothing happens in this step.',
    step: (operations: string, effect: string) => `${operations}: ${effect}.`,
    measure: 'Measure',
    measured: (results: string) => `measured ${results}`,
    entangled: (qubits: string, count: number) =>
      count === 1 ? `${qubits} is now entangled with other qubits` : `${qubits} are now entangled`,
    disentangled: (qubits: string, count: number) =>
      count === 1 ? `${qubits} is no longer entangled` : `${qubits} are no longer entangled`,
    superposition: (qubits: string, count: number) =>
      count === 1
        ? `${qubits} is now in a superposition of 0 and 1`
        : `${qubits} are now in superpositions of 0 and 1`,
    definite: (qubit: string, value: number) => `${qubit} is now definitely ${value}`,
    phase: 'only the phase changes; the probabilities stay the same',
    probabilities: 'the probabilities change',
    unchanged: 'the state does not change',
  },
  amplitudes: {
    title: 'Amplitudes',
    view: 'Show amplitudes as',
    circles: 'Circles',
    bars: 'Bars',
    circlesHint: 'Filled area: probability. Arrow and colour: phase.',
    barsHint: 'Height: probability. Colour: phase.',
    state: 'State',
    amplitude: 'Amplitude',
    phase: 'Phase',
    legend: 'Phase colours, from 0 to 2π',
    more: (count: number) =>
      plural('en', count, {
        one: '# more state with a smaller amplitude',
        other: '# more states with smaller amplitudes',
      }),
    truncated: 'This large register lists only its largest amplitudes.',
  },
  math: {
    title: 'Math',
    operations: 'Operations in this step',
    initial: 'The initial state: no operations yet.',
    empty: 'This step has no operations.',
    matrix: (operation: string) => `Matrix of ${operation}`,
    controlled: (controls: string) => `Acts only on the part of the state where ${controls} = 1.`,
    swap: 'In the basis |00⟩, |01⟩, |10⟩, |11⟩ of the two qubits.',
    measure: (qubit: string) =>
      `Projective measurement of ${qubit}: P(0) = ⟨ψ|Π₀|ψ⟩ with Π₀ = |0⟩⟨0|, then the state is renormalised.`,
    state: 'State',
    ket: (terms: string) => `|ψ⟩ = ${terms}`,
    moreTerms: (count: number) =>
      plural('en', count, { one: '+ # more term', other: '+ # more terms' }),
    qubits: 'Per qubit',
    qubit: 'Qubit',
    length: '|r|',
    lengthHint:
      'Bloch vector (x, y, z). A length |r| below 1 means the qubit is entangled with others: it has no state of its own.',
  },
  bloch: {
    title: 'Bloch spheres',
    choose: 'Qubit shown in 3D',
    vector: (qubit: string, x: string, y: string, z: string, length: string) =>
      `Bloch vector of ${qubit}: x ${x}, y ${y}, z ${z}, length ${length}`,
    turn: 'Drag or use the arrow keys to turn the sphere.',
    shortHint:
      'A shorter arrow means the qubit is entangled with others; at the centre it has no direction of its own.',
  },
  zoom: {
    label: 'Zoom',
    in: 'Zoom in',
    out: 'Zoom out',
    fit: 'Fit',
    reset: 'Back to 100 %',
    level: (level: string, percent: number) => `Zoom ${percent} %, ${level} view`,
    levels: { far: 'overview', middle: 'gates', close: 'close-up' },
  },
  subset: {
    showing: (range: string, total: number) => `Visible qubits: ${range} of ${total}`,
    hint: 'Only part of the register is on screen. Qubits entangled with the rest have no amplitudes of their own, so this view shows what is physical for them: joint probabilities, Bloch vectors and correlations.',
    marginals: 'Joint probabilities of the visible qubits',
    tooMany:
      'Too many visible qubits to list their joint probabilities; zoom in or scroll to see fewer.',
    entanglement: 'Entanglement and correlation',
    entanglementHint:
      'Mutual information between qubits: 2 bits for a Bell pair, 1 bit for a classical correlation.',
    pair: (a: string, b: string, bits: string, value: number) =>
      `${a} ↔ ${b}: ${bits} ${value === 1 ? 'bit' : 'bits'}`,
    none: 'The visible qubits are not correlated.',
    outside: (qubit: string) => `${qubit} is entangled with qubits outside the view.`,
  },
  measureStage: {
    probabilities: 'Measuring: these are the odds',
    outcome: 'Random outcome drawn',
    collapse: 'The state collapses onto the outcome',
  },
  shots: {
    title: 'Shots',
    hint: 'Run the circuit many times, like real hardware, and count the measured outcomes. Without measurements every qubit is read at the end.',
    count: 'Number of shots',
    seed: 'Seed',
    newSeed: 'New seed',
    run: 'Run',
    cancel: 'Cancel',
    running: 'Running…',
    invalid: (max: number) => `Choose between 1 and ${max} shots.`,
    summary: (shots: string, seed: string, sampled: boolean, milliseconds: string) =>
      `${shots} shots with seed ${seed}, ${
        sampled ? 'sampled from the final state' : 'each one simulated'
      }, in ${milliseconds} ms.`,
    stale: 'These counts belong to an earlier version of the circuit.',
    outcomes: 'Outcomes',
    counts: 'Count',
    frequency: 'Frequency',
    more: (count: number) =>
      plural('en', count, {
        one: '# rarer outcome not shown',
        other: '# rarer outcomes not shown',
      }),
  },
  units: {
    qubits: (count: number) => plural('en', count, { one: '# qubit', other: '# qubits' }),
  },
}
