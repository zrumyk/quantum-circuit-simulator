import { useMessages } from '../state/settings'
import { LanguageSwitcher } from './settings/LanguageSwitcher'
import { ThemeSwitcher } from './settings/ThemeSwitcher'

export function AppHeader() {
  const t = useMessages()
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-panel px-4 py-2">
      <h1 className="text-lg font-semibold tracking-tight">{t.app.title}</h1>
      <div className="flex items-center gap-3">
        <ThemeSwitcher />
        <LanguageSwitcher />
      </div>
    </header>
  )
}
