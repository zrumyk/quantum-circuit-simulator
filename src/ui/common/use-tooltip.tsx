import {
  type FocusEvent,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'

const HIDE_DELAY_MS = 120

/**
 * A tooltip shown on hover and keyboard focus, next to its trigger. It meets WCAG 1.4.13: Escape
 * dismisses it, the pointer can move onto it without it disappearing, and it stays until hover or
 * focus ends. Spread `triggerProps` on the trigger and render `tooltip` anywhere.
 */
export function useTooltip(content: ReactNode) {
  const id = useId()
  const [anchor, setAnchor] = useState<DOMRect | null>(null)
  const [tooltipNode, setTooltipNode] = useState<HTMLDivElement | null>(null)
  const hideTimer = useRef<number | undefined>(undefined)

  const showAt = (element: HTMLElement) => {
    window.clearTimeout(hideTimer.current)
    setAnchor(element.getBoundingClientRect())
  }
  const hideSoon = () => {
    window.clearTimeout(hideTimer.current)
    hideTimer.current = window.setTimeout(() => setAnchor(null), HIDE_DELAY_MS)
  }

  useEffect(() => {
    if (!anchor) return undefined
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAnchor(null)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [anchor])

  // Hovering the tooltip itself keeps it open.
  useEffect(() => {
    if (!tooltipNode) return undefined
    const timer = hideTimer
    const keep = () => window.clearTimeout(timer.current)
    const leave = () => {
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setAnchor(null), HIDE_DELAY_MS)
    }
    tooltipNode.addEventListener('mouseenter', keep)
    tooltipNode.addEventListener('mouseleave', leave)
    return () => {
      tooltipNode.removeEventListener('mouseenter', keep)
      tooltipNode.removeEventListener('mouseleave', leave)
    }
  }, [tooltipNode])

  useEffect(() => () => window.clearTimeout(hideTimer.current), [])

  const triggerProps = {
    'aria-describedby': id,
    onMouseEnter: (event: MouseEvent<HTMLElement>) => showAt(event.currentTarget),
    onMouseLeave: hideSoon,
    onFocus: (event: FocusEvent<HTMLElement>) => showAt(event.currentTarget),
    onBlur: () => setAnchor(null),
  }

  // Always in the DOM so aria-describedby resolves; visible only while anchored.
  const tooltip = createPortal(
    <div
      ref={setTooltipNode}
      id={id}
      role="tooltip"
      hidden={!anchor}
      className="fixed z-50 max-w-64 rounded-md border border-line bg-panel px-3 py-2 text-sm shadow-lg"
      style={anchor ? { left: anchor.right + 8, top: anchor.top } : undefined}
    >
      {content}
    </div>,
    document.body,
  )

  return { triggerProps, tooltip }
}
