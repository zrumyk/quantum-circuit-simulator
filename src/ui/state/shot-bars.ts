import type { ShotsResult } from '../../worker/protocol'

/** Most bars drawn; the rest are summarised. */
const MAX_BARS = 32

/** The most frequent outcomes, sorted by value. */
export function topCounts(result: ShotsResult, limit = MAX_BARS) {
  const all = Array.from(result.outcomes, (value, k) => ({
    value,
    count: result.counts[k] ?? 0,
  }))
  const kept =
    all.length > limit
      ? all
          .toSorted((a, b) => b.count - a.count)
          .slice(0, limit)
          .toSorted((a, b) => a.value - b.value)
      : all
  return { bars: kept, hidden: all.length - kept.length }
}
