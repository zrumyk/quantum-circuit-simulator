import { useApplySettings, useMessages } from './state/settings'
import { AppHeader } from './ui/AppHeader'

function App() {
  useApplySettings()
  const t = useMessages()
  return (
    <div className="flex min-h-dvh flex-col bg-surface text-ink">
      <AppHeader />
      <main className="flex flex-1 items-center justify-center px-6 text-center">
        <p className="max-w-prose text-ink-muted">{t.app.tagline}</p>
      </main>
    </div>
  )
}

export default App
