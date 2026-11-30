import { useRef } from 'react'
import type { ButtonHTMLAttributes, PointerEvent } from 'react'

/**
 * Button for use inside swipeable rows. Fires on finger lift when the finger
 * barely moved, so a tap is never mistaken for (or swallowed by) a swipe.
 * Keyboard activation still works through onClick.
 */
export default function TapButton({ onTap, children, ...rest }: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> & { onTap: () => void }) {
  const start = useRef<{ x: number; y: number } | null>(null)
  const handled = useRef(false)
  const down = (event: PointerEvent) => { start.current = { x: event.clientX, y: event.clientY }; handled.current = false }
  const up = (event: PointerEvent) => {
    const from = start.current
    start.current = null
    if (!from || Math.hypot(event.clientX - from.x, event.clientY - from.y) > 10) return
    handled.current = true
    onTap()
  }
  return <button type="button" {...rest} style={{ touchAction: 'pan-x pan-y', ...rest.style }} onPointerDown={down} onPointerUp={up} onPointerCancel={() => { start.current = null }} onClick={() => { if (!handled.current) onTap(); handled.current = false }}>{children}</button>
}
