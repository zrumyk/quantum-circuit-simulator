import { useMessages } from '../../state/settings'

/** The editor's keyboard shortcuts, folded away until needed. */
export function KeyboardHelp() {
  const t = useMessages()
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-ink-muted hover:text-ink">
        {t.editor.keys.title}
      </summary>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        {t.editor.keys.items.map(([keys, action]) => (
          <div key={keys} className="contents">
            <dt>
              <kbd className="rounded border border-line bg-panel px-1.5 font-mono text-xs">
                {keys}
              </kbd>
            </dt>
            <dd className="text-ink-muted">{action}</dd>
          </div>
        ))}
      </dl>
    </details>
  )
}
