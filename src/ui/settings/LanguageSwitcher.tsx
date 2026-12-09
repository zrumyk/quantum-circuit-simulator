import { isLanguage, LANGUAGE_NAMES, LANGUAGES } from '../../i18n/format'
import { useMessages, useSettings } from '../../state/settings'

/** Native select; each option is labelled in its own language. */
export function LanguageSwitcher() {
  const t = useMessages()
  const language = useSettings((s) => s.language)
  const setLanguage = useSettings((s) => s.setLanguage)

  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="sr-only">{t.settings.language.label}</span>
      <select
        value={language}
        onChange={(event) => {
          if (isLanguage(event.target.value)) setLanguage(event.target.value)
        }}
        className="rounded-md border border-line bg-panel px-2 py-1 text-ink focus-visible:outline-2 focus-visible:outline-accent"
      >
        {LANGUAGES.map((code) => (
          <option key={code} value={code} lang={code}>
            {LANGUAGE_NAMES[code]}
          </option>
        ))}
      </select>
    </label>
  )
}
