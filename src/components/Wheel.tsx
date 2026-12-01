import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'

const ITEM = 38
const VISIBLE = 5

export type WheelItem<T> = { value: T; label: string }

/**
 * One iOS-style picker column: scroll (or flick) and it snaps to the row under the band.
 * Starts on `value`; reports the new value once scrolling settles. Several columns sit in a WheelGroup.
 */
export function Wheel<T extends string | number>({ items, value, onChange, className = '', ariaLabel }: { items: WheelItem<T>[]; value: T; onChange: (value: T) => void; className?: string; ariaLabel?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const settle = useRef<number | undefined>(undefined)
  const scrolling = useRef(false)
  const exact = items.findIndex(item => item.value === value)
  // a stored value between steps (e.g. 70.3 kg on a 0.5 wheel) lands on the nearest row
  const index = exact >= 0 ? exact : typeof value === 'number' ? items.reduce((best, item, i) => Math.abs(Number(item.value) - value) < Math.abs(Number(items[best].value) - value) ? i : best, 0) : 0
  const [top, setTop] = useState(index * ITEM)

  // jump to the value on mount and whenever it changes from outside (not while the user is spinning)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || scrolling.current) return
    if (Math.abs(el.scrollTop - index * ITEM) > 1) { el.scrollTop = index * ITEM; setTop(index * ITEM) }
  }, [index])
  useEffect(() => () => window.clearTimeout(settle.current), [])

  const onScroll = () => {
    const el = ref.current
    if (!el) return
    scrolling.current = true
    setTop(el.scrollTop)
    window.clearTimeout(settle.current)
    settle.current = window.setTimeout(() => {
      scrolling.current = false
      const next = Math.min(items.length - 1, Math.max(0, Math.round(el.scrollTop / ITEM)))
      if (items[next] && next !== index) onChange(items[next].value)
    }, 110)
  }

  const step = (delta: number) => {
    const next = Math.min(items.length - 1, Math.max(0, index + delta))
    ref.current?.scrollTo({ top: next * ITEM, behavior: 'smooth' })
  }

  return <div
    ref={ref}
    role="listbox"
    tabIndex={0}
    aria-label={ariaLabel}
    onScroll={onScroll}
    onKeyDown={event => { if (event.key === 'ArrowDown') { event.preventDefault(); step(1) } if (event.key === 'ArrowUp') { event.preventDefault(); step(-1) } }}
    className={`scrollbar-none relative z-10 snap-y snap-mandatory overflow-y-auto overscroll-contain outline-none ${className}`}
    style={{ height: ITEM * VISIBLE, paddingBlock: ITEM * 2, maskImage: 'linear-gradient(to bottom, transparent, #000 32%, #000 68%, transparent)', WebkitMaskImage: 'linear-gradient(to bottom, transparent, #000 32%, #000 68%, transparent)' }}
  >
    {items.map((item, i) => {
      const distance = Math.min(2.5, Math.abs(i * ITEM - top) / ITEM)
      return <div
        key={String(item.value)}
        role="option"
        aria-selected={item.value === value}
        onClick={() => ref.current?.scrollTo({ top: i * ITEM, behavior: 'smooth' })}
        className="tabular flex snap-center items-center justify-center whitespace-nowrap px-1 text-[19px] text-ink"
        style={{ height: ITEM, opacity: 1 - distance * 0.3, transform: `perspective(300px) rotateX(${(i * ITEM - top) / ITEM * -16}deg) scale(${1 - distance * 0.06})` }}
      >{item.label}</div>
    })}
  </div>
}

/** Columns side by side over one shared highlight band, like the iOS time picker. */
export function WheelGroup({ children }: { children: ReactNode }) {
  return <div className="relative flex items-stretch justify-center gap-1 rounded-[20px] bg-white px-2">
    <div className="pointer-events-none absolute inset-x-2 rounded-[12px] bg-black/[.05]" style={{ top: ITEM * 2, height: ITEM }} />
    {children}
  </div>
}

/** A settings-style row that shows the current value and opens its wheels underneath when tapped. */
export function PickerRow({ label, display, open, onToggle, children }: { label: string; display: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return <div className="border-b border-black/[.05] last:border-b-0">
    <button onClick={onToggle} aria-expanded={open} className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 text-left text-sm">
      <span className="font-medium">{label}</span>
      <span className={`tabular flex items-center gap-1 rounded-full px-3 py-1.5 ${open ? 'bg-ink text-white' : 'bg-paper text-ink'}`}>{display}<ChevronDown size={14} className={`transition ${open ? 'rotate-180' : 'opacity-40'}`} /></span>
    </button>
    {open && <div className="px-2 pb-3">{children}</div>}
  </div>
}

/** Numbers from `from` to `to` (inclusive) in `step`s, labelled with an optional suffix. */
export function range(from: number, to: number, step = 1, suffix = ''): WheelItem<number>[] {
  const items: WheelItem<number>[] = []
  const decimals = step < 1 ? 1 : 0
  for (let v = from; v <= to + 1e-9; v += step) {
    const value = Number(v.toFixed(decimals))
    items.push({ value, label: `${decimals ? value.toFixed(1) : value}${suffix}` })
  }
  return items
}
