/** Number formatting for the math views: short, with trailing zeros trimmed. */

/** A real number with at most `digits` decimals, "−0" shown as "0", using a real minus sign. */
export function formatReal(value: number, digits = 3): string {
  const rounded = Number(value.toFixed(digits))
  if (Object.is(rounded, -0) || rounded === 0) return '0'
  return String(rounded).replace('-', '−')
}

/** A complex number such as "0.707", "−0.5i" or "0.5 + 0.5i". */
export function formatComplex(re: number, im: number, digits = 3): string {
  const r = formatReal(re, digits)
  const i = formatReal(Math.abs(im), digits)
  if (i === '0') return r
  const imaginary = `${i === '1' ? '' : i}i`
  if (r === '0') return im < 0 ? `−${imaginary}` : imaginary
  return `${r} ${im < 0 ? '−' : '+'} ${imaginary}`
}
