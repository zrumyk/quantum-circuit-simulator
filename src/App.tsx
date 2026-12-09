import { useApplySettings } from './state/settings'
import { AppHeader } from './ui/AppHeader'
import { AppShell } from './ui/layout/AppShell'

function App() {
  useApplySettings()
  return (
    <div className="flex h-dvh flex-col bg-surface text-ink">
      <AppHeader />
      <main className="flex min-h-0 flex-1">
        <AppShell />
      </main>
    </div>
  )
}

export default App
