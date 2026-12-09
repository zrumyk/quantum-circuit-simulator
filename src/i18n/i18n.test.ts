import { describe, expect, it } from 'vitest'
import { detectLanguage, isLanguage, LANGUAGES, plural } from './format'
import { DICTIONARIES } from './messages'

/** Paths of all leaves, so dictionaries can be compared structurally at runtime too. */
function leafPaths(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix]
  return Object.entries(value).flatMap(([key, child]) =>
    leafPaths(child, prefix ? `${prefix}.${key}` : key),
  )
}

describe('language detection', () => {
  it('takes the first supported base language', () => {
    expect(detectLanguage(['uk-UA', 'en-US'])).toBe('uk')
    expect(detectLanguage(['de-DE', 'en-GB'])).toBe('en')
    expect(detectLanguage(['UK'])).toBe('uk')
    expect(detectLanguage(['de', 'fr'])).toBe('en')
    expect(detectLanguage([])).toBe('en')
    expect(isLanguage('uk')).toBe(true)
    expect(isLanguage('ru')).toBe(false)
  })
})

describe('plural', () => {
  it('uses English one/other', () => {
    expect(DICTIONARIES.en.units.qubits(1)).toBe('1 qubit')
    expect(DICTIONARIES.en.units.qubits(2)).toBe('2 qubits')
    expect(DICTIONARIES.en.units.qubits(0)).toBe('0 qubits')
  })

  it('uses Ukrainian one/few/many', () => {
    const q = DICTIONARIES.uk.units.qubits
    expect([1, 2, 4, 5, 11, 21, 22, 25].map(q)).toEqual([
      '1 кубіт',
      '2 кубіти',
      '4 кубіти',
      '5 кубітів',
      '11 кубітів',
      '21 кубіт',
      '22 кубіти',
      '25 кубітів',
    ])
  })

  it('formats the number for the language', () => {
    expect(plural('en', 1500, { other: '# items' })).toBe('1,500 items')
    expect(plural('uk', 1.5, { one: '# a', other: '# b' })).toBe('1,5 b')
  })
})

describe('dictionaries', () => {
  it('have the same keys in every language and no empty strings', () => {
    const reference = leafPaths(DICTIONARIES.en)
    for (const language of LANGUAGES) {
      const dictionary = DICTIONARIES[language]
      expect(leafPaths(dictionary), language).toEqual(reference)
      expect(JSON.stringify(dictionary), language).not.toMatch(/""/)
    }
  })
})
