import { useEffect } from 'react'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { detectLanguage, isLanguage, type Language } from '../i18n/format'
import { DICTIONARIES, type Messages } from '../i18n/messages'

export const THEMES = ['system', 'light', 'dark'] as const
export type ThemePreference = (typeof THEMES)[number]

/** localStorage key; the inline script in index.html reads it too, to avoid a flash. */
export const SETTINGS_STORAGE_KEY = 'qcs-settings'

export function isThemePreference(value: unknown): value is ThemePreference {
  return typeof value === 'string' && (THEMES as readonly string[]).includes(value)
}

interface Settings {
  readonly theme: ThemePreference
  readonly language: Language
}

interface SettingsStore extends Settings {
  setTheme(theme: ThemePreference): void
  setLanguage(language: Language): void
}

function browserLanguages(): readonly string[] {
  return typeof navigator === 'undefined' ? [] : navigator.languages
}

export function defaultSettings(): Settings {
  return { theme: 'system', language: detectLanguage(browserLanguages()) }
}

/** Persisted user preferences: theme and interface language. */
export const useSettings = create<SettingsStore>()(
  persist(
    (set) => ({
      ...defaultSettings(),
      setTheme: (theme) => set({ theme }),
      setLanguage: (language) => set({ language }),
    }),
    {
      name: SETTINGS_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ theme, language }): Settings => ({ theme, language }),
      // Stored data is untrusted: keep only values the app knows.
      merge: (persisted, current) => {
        const stored = (persisted ?? {}) as Partial<Record<keyof Settings, unknown>>
        return {
          ...current,
          ...(isThemePreference(stored.theme) ? { theme: stored.theme } : {}),
          ...(isLanguage(stored.language) ? { language: stored.language } : {}),
        }
      },
    },
  ),
)

/** Messages in the current interface language. */
export function useMessages(): Messages {
  return DICTIONARIES[useSettings((s) => s.language)]
}

/** Reflects the settings on <html>: theme class, `lang` and the document title. */
export function useApplySettings(): void {
  const theme = useSettings((s) => s.theme)
  const language = useSettings((s) => s.language)

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('light', theme === 'light')
    root.classList.toggle('dark', theme === 'dark')
  }, [theme])

  useEffect(() => {
    document.documentElement.lang = language
    document.title = DICTIONARIES[language].app.title
  }, [language])
}
