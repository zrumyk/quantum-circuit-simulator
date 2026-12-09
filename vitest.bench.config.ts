import { defineConfig } from 'vitest/config'

/** Engine benchmarks (`npm run bench`), kept out of the unit test run. */
export default defineConfig({
  test: {
    environment: 'node',
    benchmark: { include: ['bench/**/*.bench.ts'] },
  },
})
