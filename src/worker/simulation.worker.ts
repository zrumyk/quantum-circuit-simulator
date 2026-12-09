/// <reference lib="webworker" />
import { createEngine } from './engine'
import { transferables, type WorkerRequest } from './protocol'

/** Worker entry: wires the engine to the worker's message port. */
const scope = self as unknown as DedicatedWorkerGlobalScope

const engine = createEngine((response) => scope.postMessage(response, transferables(response)))

scope.addEventListener('message', (event: MessageEvent<WorkerRequest>) => {
  void engine.handle(event.data)
})
