import { useEffect, useId } from 'react'
import { currentStep, SPEEDS, STEP_MS, type Speed, usePlayer } from '../../state/player'
import { useMessages, useSettings } from '../../state/settings'
import { isTypingTarget } from '../common/keys'

const buttonClass =
  'flex h-8 min-w-8 items-center justify-center rounded-md border border-line bg-panel px-2 hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-40'

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 16 16" width={16} height={16} aria-hidden="true">
      <path d={d} fill="currentColor" />
    </svg>
  )
}

const ICONS = {
  play: 'M4 2.5v11l9-5.5z',
  pause: 'M3.5 2.5h3v11h-3zM9.5 2.5h3v11h-3z',
  back: 'M3 2.5h2v11H3zM13 2.5v11L6 8z',
  forward: 'M11 2.5h2v11h-2zM3 2.5v11L10 8z',
}

/** Plays a timer while playing; one tick per step at the chosen speed. */
function usePlayback(total: number) {
  const playing = usePlayer((s) => s.playing)
  const speed = usePlayer((s) => s.speed)
  useEffect(() => {
    if (!playing) return undefined
    const timer = window.setInterval(() => usePlayer.getState().advance(total), STEP_MS / speed)
    return () => window.clearInterval(timer)
  }, [playing, speed, total])
}

/** J / K / L anywhere outside text fields, like a video player. */
function usePlayerKeys(total: number) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || isTypingTarget(event.target)) return
      const player = usePlayer.getState()
      const key = event.key.toLowerCase()
      if (key === 'k') {
        if (player.playing) player.pause()
        else player.play(total)
      } else if (key === 'j') player.stepBy(-1, total)
      else if (key === 'l') player.stepBy(1, total)
      else return
      event.preventDefault()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [total])
}

/**
 * Play, pause, step, speed and a timeline scrubber over the `total` steps of a run (the initial
 * state plus one per column).
 */
export function Player({ total }: { total: number }) {
  const t = useMessages()
  const player = usePlayer()
  const captions = useSettings((s) => s.captions)
  const setCaptions = useSettings((s) => s.setCaptions)
  const step = currentStep(player, total)
  const steps = total - 1
  const scrubberId = useId()
  const keysId = useId()
  usePlayback(total)
  usePlayerKeys(total)

  return (
    <section aria-label={t.player.label} className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        className={buttonClass}
        onClick={() => player.stepBy(-1, total)}
        disabled={step === 0}
        aria-label={t.player.back}
        title={`${t.player.back} (J)`}
      >
        <Icon d={ICONS.back} />
      </button>
      <button
        type="button"
        className={buttonClass}
        onClick={() => (player.playing ? player.pause() : player.play(total))}
        disabled={steps === 0}
        aria-label={player.playing ? t.player.pause : t.player.play}
        aria-describedby={keysId}
        title={`${player.playing ? t.player.pause : t.player.play} (K)`}
      >
        <Icon d={player.playing ? ICONS.pause : ICONS.play} />
      </button>
      <button
        type="button"
        className={buttonClass}
        onClick={() => player.stepBy(1, total)}
        disabled={step >= steps}
        aria-label={t.player.forward}
        title={`${t.player.forward} (L)`}
      >
        <Icon d={ICONS.forward} />
      </button>
      <label className="flex items-center gap-1 text-sm">
        <span className="sr-only">{t.player.speed}</span>
        <select
          value={player.speed}
          onChange={(event) => player.setSpeed(Number(event.target.value) as Speed)}
          className="h-8 rounded-md border border-line bg-panel px-1 text-sm focus-visible:outline-2 focus-visible:outline-accent"
        >
          {SPEEDS.map((speed) => (
            <option key={speed} value={speed}>
              {`${speed}×`}
            </option>
          ))}
        </select>
      </label>
      <label htmlFor={scrubberId} className="sr-only">
        {t.player.timeline}
      </label>
      <input
        id={scrubberId}
        type="range"
        min={0}
        max={Math.max(0, steps)}
        step={1}
        value={step}
        disabled={steps === 0}
        onChange={(event) => player.seek(Number(event.target.value), total)}
        aria-valuetext={t.player.position(step, steps)}
        className="min-w-32 flex-1 accent-accent"
      />
      <span className="min-w-28 text-sm text-ink-muted tabular-nums">
        {t.player.position(step, steps)}
      </span>
      <label className="flex items-center gap-1.5 text-sm">
        <input
          type="checkbox"
          checked={captions}
          onChange={(event) => setCaptions(event.target.checked)}
          className="accent-accent"
        />
        {t.player.captions}
      </label>
      <span id={keysId} className="sr-only">
        {t.player.keys}
      </span>
    </section>
  )
}
