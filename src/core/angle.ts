/**
 * Angles as people write them: multiples of π ("π/2", "3pi/4", "-2π"), plain radians ("0.5"),
 * arithmetic ("pi/2 + 0.1") and degrees ("90°", "45 deg").
 */

const DENOMINATORS = [1, 2, 3, 4, 6, 8, 12, 16] as const

/** Short display form: a fraction of π when the angle is one, otherwise radians. */
export function formatAngle(radians: number): string {
  if (!Number.isFinite(radians)) return String(radians)
  const turns = radians / Math.PI
  for (const q of DENOMINATORS) {
    const p = Math.round(turns * q)
    if (Math.abs(turns * q - p) < 1e-9) {
      if (p === 0) return '0'
      const sign = p < 0 ? '−' : ''
      const numerator = Math.abs(p) === 1 ? 'π' : `${Math.abs(p)}π`
      return `${sign}${numerator}${q === 1 ? '' : `/${q}`}`
    }
  }
  return Number(radians.toFixed(3)).toString().replace('-', '−')
}

type Token = number | 'pi' | '+' | '-' | '*' | '/' | '(' | ')'

function tokenize(text: string): Token[] | null {
  const tokens: Token[] = []
  let k = 0
  while (k < text.length) {
    const rest = text.slice(k)
    const space = /^\s+/.exec(rest)
    if (space) {
      k += space[0].length
      continue
    }
    const number = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(rest)
    if (number) {
      tokens.push(Number(number[0]))
      k += number[0].length
      continue
    }
    if (rest.startsWith('π')) {
      tokens.push('pi')
      k += 1
      continue
    }
    if (/^pi/i.test(rest)) {
      tokens.push('pi')
      k += 2
      continue
    }
    const char = rest[0]
    // Unicode minus and multiplication signs are accepted too.
    if (char === '−') tokens.push('-')
    else if (char === '×' || char === '·') tokens.push('*')
    else if (char === '+' || char === '-' || char === '*' || char === '/') tokens.push(char)
    else if (char === '(' || char === ')') tokens.push(char)
    else return null
    k += 1
  }
  return tokens
}

/** Recursive-descent parser over the tokens; `null` on any syntax error. */
function evaluate(tokens: readonly Token[]): number | null {
  let pos = 0
  const peek = () => tokens[pos]

  const primary = (): number | null => {
    const token = peek()
    if (typeof token === 'number') {
      pos++
      return token
    }
    if (token === 'pi') {
      pos++
      return Math.PI
    }
    if (token === '(') {
      pos++
      const value = expression()
      if (value === null || peek() !== ')') return null
      pos++
      return value
    }
    return null
  }

  const factor = (): number | null => {
    const token = peek()
    if (token === '-' || token === '+') {
      pos++
      const value = factor()
      return value === null ? null : token === '-' ? -value : value
    }
    return primary()
  }

  const term = (): number | null => {
    let value = factor()
    while (value !== null) {
      const token = peek()
      if (token === '*' || token === '/') {
        pos++
        const right = factor()
        if (right === null) return null
        value = token === '*' ? value * right : value / right
      } else if (token === 'pi' || token === '(' || typeof token === 'number') {
        // Implicit multiplication: "2π", "3pi", "2(π/3)".
        const right = primary()
        if (right === null) return null
        value *= right
      } else break
    }
    return value
  }

  const expression = (): number | null => {
    let value = term()
    while (value !== null) {
      const token = peek()
      if (token !== '+' && token !== '-') break
      pos++
      const right = term()
      if (right === null) return null
      value = token === '+' ? value + right : value - right
    }
    return value
  }

  const value = expression()
  return value !== null && pos === tokens.length ? value : null
}

/** Parses an angle in radians; `null` when the text is not a finite angle. */
export function parseAngle(text: string): number | null {
  let source = text.trim()
  let scale = 1
  const degrees = /(°|deg)$/i.exec(source)
  if (degrees) {
    source = source.slice(0, -degrees[0].length)
    scale = Math.PI / 180
  }
  if (source.trim() === '') return null
  const tokens = tokenize(source)
  if (!tokens) return null
  const value = evaluate(tokens)
  if (value === null) return null
  const radians = value * scale
  return Number.isFinite(radians) ? radians : null
}
