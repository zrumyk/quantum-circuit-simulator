import { useEffect, useState } from 'react'
import type { Circuit } from '../core/circuit'
import { SupersededError } from '../worker/client'
import type { RunSummary, SubsetSummary } from '../worker/protocol'
import { useSimulationClient } from './use-simulation'

/** Pause before asking the worker, so scrolling and playback do not flood it. */
const SUBSET_DELAY_MS = 150

export interface SubsetState {
  /** The latest summary; may belong to an earlier step or set of qubits while `loading`. */
  readonly subset: SubsetSummary | null
  readonly loading: boolean
}

interface Settled {
  readonly key: string
  readonly subset: SubsetSummary
}

/**
 * Joint marginals and pairwise mutual information of `qubits` at player step `step` (the state
 * after column step − 1), computed in the worker on request. Waits until `result` belongs to
 * `circuit`, so the worker recomputes the same run.
 */
export function useSubset(
  circuit: Circuit | null,
  seed: number,
  result: RunSummary | undefined,
  step: number,
  qubits: readonly number[],
): SubsetState {
  const client = useSimulationClient()
  const [settled, setSettled] = useState<Settled | null>(null)
  const ready =
    circuit !== null &&
    result !== undefined &&
    result.numQubits === circuit.numQubits &&
    result.columns.length === circuit.columns.length + 1 &&
    qubits.length > 0
  const key = ready ? `${seed}|${step}|${qubits.join(',')}|${result.columns.length}` : ''

  useEffect(() => {
    if (!ready || !circuit) return undefined
    let job: { id: number } | undefined
    let active = true
    const timer = setTimeout(() => {
      const request = client.subset(circuit, seed, step - 1, qubits)
      job = request
      request.promise.then(
        (subset) => {
          if (active) setSettled({ key, subset })
        },
        (error: unknown) => {
          if (!(error instanceof SupersededError)) console.error(error)
        },
      )
    }, SUBSET_DELAY_MS)
    return () => {
      active = false
      clearTimeout(timer)
      if (job) client.cancel(job.id)
    }
  }, [client, circuit, key, ready, seed, step, qubits])

  return { subset: settled?.subset ?? null, loading: settled?.key !== key }
}

/** The label of a joint outcome of `qubits`: highest qubit first, like basis states. */
export function subsetLabel(value: number, qubits: readonly number[]): string {
  let label = ''
  for (let j = qubits.length - 1; j >= 0; j--) label += (value >> j) & 1
  return label
}

/** Mutual information above this (in bits) counts as a link worth drawing. */
export const LINK_THRESHOLD = 0.02

/** Pairs of qubits with their mutual information, strongest first. */
export function linkedPairs(
  subset: SubsetSummary,
  threshold = LINK_THRESHOLD,
): { a: number; b: number; bits: number }[] {
  const { qubits, pairwise } = subset
  const k = qubits.length
  const pairs: { a: number; b: number; bits: number }[] = []
  for (let i = 0; i < k; i++) {
    for (let j = i + 1; j < k; j++) {
      const bits = pairwise[i * k + j] ?? 0
      if (bits > threshold) pairs.push({ a: qubits[i] ?? 0, b: qubits[j] ?? 0, bits })
    }
  }
  return pairs.toSorted((x, y) => y.bits - x.bits)
}
