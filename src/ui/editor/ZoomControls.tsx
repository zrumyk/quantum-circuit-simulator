import { useEffect } from 'react'
import { useMessages } from '../../state/settings'
import { detailLevel, useView, ZOOM_MAX, ZOOM_MIN, ZOOM_STEP } from '../../state/view'
import { isTypingTarget } from '../common/keys'

const buttonClass =
  'flex h-7 min-w-7 items-center justify-center rounded-md border border-line bg-panel px-2 text-sm hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-40'

/** + / = zoom in, − zoom out, 0 fits the circuit; anywhere outside text fields. */
function useZoomKeys(onFit: () => void) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || isTypingTarget(event.target)) return
      const view = useView.getState()
      if (event.key === '+' || event.key === '=') view.zoomBy(ZOOM_STEP)
      else if (event.key === '-' || event.key === '_') view.zoomBy(1 / ZOOM_STEP)
      else if (event.key === '0') onFit()
      else return
      event.preventDefault()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onFit])
}

/** Zoom out, the zoom and detail level (click: 100 %), zoom in, and fit. */
export function ZoomControls({ onFit }: { onFit: () => void }) {
  const t = useMessages()
  const zoom = useView((s) => s.zoom)
  const zoomBy = useView((s) => s.zoomBy)
  const setZoom = useView((s) => s.setZoom)
  const level = detailLevel(zoom)
  useZoomKeys(onFit)

  return (
    <fieldset className="flex items-center gap-1">
      <legend className="sr-only">{t.zoom.label}</legend>
      <button
        type="button"
        className={buttonClass}
        onClick={() => zoomBy(1 / ZOOM_STEP)}
        disabled={zoom <= ZOOM_MIN}
        aria-label={t.zoom.out}
        title={`${t.zoom.out} (−)`}
      >
        −
      </button>
      <button
        type="button"
        className={`${buttonClass} min-w-24 tabular-nums`}
        onClick={() => setZoom(1)}
        title={t.zoom.reset}
        aria-label={`${t.zoom.level(t.zoom.levels[level], Math.round(zoom * 100))}. ${t.zoom.reset}`}
      >
        {Math.round(zoom * 100)} % · {t.zoom.levels[level]}
      </button>
      <button
        type="button"
        className={buttonClass}
        onClick={() => zoomBy(ZOOM_STEP)}
        disabled={zoom >= ZOOM_MAX}
        aria-label={t.zoom.in}
        title={`${t.zoom.in} (+)`}
      >
        +
      </button>
      <button type="button" className={buttonClass} onClick={onFit} title={`${t.zoom.fit} (0)`}>
        {t.zoom.fit}
      </button>
    </fieldset>
  )
}
