import {
  createContext,
  createElement,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from 'react'
import type { Circuit } from '../core/circuit'
import { createSimulationClient, type SimulationClient, SupersededError } from '../worker/client'
import type { RunSummary } from '../worker/protocol'

export type SimulationStatus =
  | { readonly status: 'idle' }
  /** `previous` is the last finished result, so views can keep showing it while a run is busy. */
  | { readonly status: 'running'; readonly previous: RunSummary | undefined }
  | { readonly status: 'done'; readonly result: RunSummary }
  | { readonly status: 'error'; readonly message: string }

const ClientContext = createContext<SimulationClient | null>(null)

/** Supplies a specific client (tests, or several independent simulations). */
export function SimulationProvider({
  client,
  children,
}: {
  client: SimulationClient
  children: ReactNode
}) {
  return createElement(ClientContext.Provider, { value: client }, children)
}

let defaultClient: SimulationClient | undefined

/** One shared worker for the whole app, created on first use. */
function getDefaultClient(): SimulationClient {
  defaultClient ??= createSimulationClient()
  return defaultClient
}

/** The client from the nearest provider, or the shared default. */
export function useSimulationClient(): SimulationClient {
  return useContext(ClientContext) ?? getDefaultClient()
}

/** The settled outcome of one run, remembered with the inputs it belongs to. */
interface Settled {
  readonly circuit: Circuit
  readonly seed: number | undefined
  readonly result: RunSummary | undefined
  readonly message: string | undefined
  /** The latest successful result, kept across errors. */
  readonly lastResult: RunSummary | undefined
}

/**
 * Runs `circuit` in the worker whenever it (or the seed) changes. A newer run supersedes the
 * previous one, whose result is then ignored. The status is derived during render: inputs
 * without a settled outcome are "running".
 */
export function useSimulation(circuit: Circuit | null, seed?: number): SimulationStatus {
  const client = useSimulationClient()
  const [settled, setSettled] = useState<Settled | null>(null)

  useEffect(() => {
    if (!circuit) return undefined
    let active = true
    client.run(circuit, seed).then(
      (result) => {
        if (active) {
          setSettled({ circuit, seed, result, message: undefined, lastResult: result })
        }
      },
      (error: unknown) => {
        if (!active || error instanceof SupersededError) return
        const message = error instanceof Error ? error.message : String(error)
        setSettled((previous) => ({
          circuit,
          seed,
          result: undefined,
          message,
          lastResult: previous?.lastResult,
        }))
      },
    )
    return () => {
      active = false
    }
  }, [client, circuit, seed])

  if (!circuit) return { status: 'idle' }
  if (settled && settled.circuit === circuit && settled.seed === seed) {
    if (settled.result) return { status: 'done', result: settled.result }
    return { status: 'error', message: settled.message ?? '' }
  }
  return { status: 'running', previous: settled?.lastResult }
}
