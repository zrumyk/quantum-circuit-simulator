import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'
import '@testing-library/jest-dom/vitest'

// Unmount rendered trees between tests (Vitest globals are off, so this is not automatic).
afterEach(cleanup)

// jsdom has no layout engine and no ResizeObserver; resizable panels need the constructor.
if (!('ResizeObserver' in globalThis)) {
  class ResizeObserverStub {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  Object.defineProperty(globalThis, 'ResizeObserver', { value: ResizeObserverStub, writable: true })
}

// jsdom has no 2D canvas; views that draw on one check for a missing context.
Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
  value: () => null,
  writable: true,
})
