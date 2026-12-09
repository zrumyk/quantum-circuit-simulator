import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useDebounced } from './use-debounced'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('useDebounced', () => {
  it('passes a value on once it stops changing', () => {
    const { result, rerender } = renderHook(({ value }) => useDebounced(value, 100), {
      initialProps: { value: 1 },
    })
    expect(result.current).toBe(1)
    rerender({ value: 2 })
    act(() => vi.advanceTimersByTime(60))
    rerender({ value: 3 })
    act(() => vi.advanceTimersByTime(60))
    expect(result.current).toBe(1)
    act(() => vi.advanceTimersByTime(40))
    expect(result.current).toBe(3)
  })
})
