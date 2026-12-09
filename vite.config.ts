/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Served from https://zrumyk.github.io/quantum-circuit-simulator/
  base: '/quantum-circuit-simulator/',
  plugins: [react(), tailwindcss()],
  build: {
    // The lazily loaded 3D Bloch sphere chunk (three.js + React Three Fiber) is about 0.9 MB
    // minified; it is fetched only when a sphere is shown, never on the first render.
    chunkSizeWarningLimit: 1000,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/main.tsx'],
    },
  },
})
