import type { Circuit } from '../core/circuit'
import { type MeasurementRecord, runCircuit } from '../core/simulator'
import type { ColumnSummary, RunSummary } from '../worker/protocol'
import { summarizeState } from '../worker/summary'

/** What the worker would return for a run, computed synchronously for tests. */
export function summarize(circuit: Circuit, seed = 1): RunSummary {
  const columns: ColumnSummary[] = []
  const result = runCircuit(circuit, {
    seed,
    onColumn: (column, state) => columns.push(summarizeState(state, column, [])),
  })
  // Measurement records are returned at the end, so attach them to their columns afterwards.
  const measurements: readonly MeasurementRecord[] = result.measurements
  return {
    numQubits: circuit.numQubits,
    seed: result.seed,
    durationMs: 0,
    columns: columns.map((summary) => ({
      ...summary,
      measurements: measurements.filter((m) => m.column === summary.column),
    })),
  }
}
