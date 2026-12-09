/** Language codes the interface is translated into. */
export const LANGUAGES = ['en', 'uk'] as const
export type Language = (typeof LANGUAGES)[number]

/** Each language's own name, shown in the language switcher. */
export const LANGUAGE_NAMES: Readonly<Record<Language, string>> = {
  en: 'English',
  uk: 'Українська',
}

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value)
}

/** Picks the first supported language from the browser's list (e.g. `uk-UA` → `uk`), else English. */
export function detectLanguage(preferred: readonly string[]): Language {
  for (const tag of preferred) {
    const base = tag.toLowerCase().split('-')[0]
    if (isLanguage(base)) return base
  }
  return 'en'
}

/** Plural categories of `Intl.PluralRules`; `other` is always required. */
export type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>> & { readonly other: string }

/**
 * Chooses the plural form for `count` in `language` and replaces `#` with the formatted number.
 * Ukrainian uses one / few / many (1 кубіт, 2 кубіти, 5 кубітів); English uses one / other.
 */
export function plural(language: Language, count: number, forms: PluralForms): string {
  const category = new Intl.PluralRules(language).select(count)
  const form = forms[category] ?? forms.other
  return form.replaceAll('#', new Intl.NumberFormat(language).format(count))
}
