let cached: boolean | undefined

/** True when the browser can create a WebGL context (false in tests and some locked-down setups). */
export function hasWebGL(): boolean {
  if (cached !== undefined) return cached
  try {
    if (typeof WebGLRenderingContext === 'undefined') {
      cached = false
    } else {
      const canvas = document.createElement('canvas')
      cached = Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'))
    }
  } catch {
    cached = false
  }
  return cached
}
