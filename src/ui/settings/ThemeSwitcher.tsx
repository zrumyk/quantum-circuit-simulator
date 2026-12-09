import { THEMES, useMessages, useSettings } from '../../state/settings'

/** System / light / dark as a radio group: arrow keys move between options natively. */
export function ThemeSwitcher() {
  const t = useMessages()
  const theme = useSettings((s) => s.theme)
  const setTheme = useSettings((s) => s.setTheme)

  return (
    <fieldset className="flex rounded-md border border-line p-0.5 text-sm">
      <legend className="sr-only">{t.settings.theme.label}</legend>
      {THEMES.map((option) => (
        <label
          key={option}
          className="cursor-pointer rounded px-2 py-0.5 text-ink-muted has-checked:bg-accent has-checked:text-accent-ink has-focus-visible:outline-2 has-focus-visible:outline-accent"
        >
          <input
            type="radio"
            name="theme"
            value={option}
            checked={theme === option}
            onChange={() => setTheme(option)}
            className="sr-only"
          />
          {t.settings.theme[option]}
        </label>
      ))}
    </fieldset>
  )
}
