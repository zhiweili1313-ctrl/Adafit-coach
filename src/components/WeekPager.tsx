import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'

/**
 * Horizontally swipeable pages (one week per page) using native scroll-snap,
 * so it gets momentum swiping on phones. `page` is controlled: change it to
 * scroll there; swiping reports the new page through onPageChange.
 */
export default function WeekPager<T>({ pages, page, onPageChange, renderPage, getKey, className = '' }: { pages: T[]; page: number; onPageChange: (page: number) => void; renderPage: (item: T, index: number) => ReactNode; getKey: (item: T) => string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const settle = useRef<number | undefined>(undefined)
  const current = useRef(page)
  const first = useRef(true)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const target = page * el.clientWidth
    if (Math.abs(el.scrollLeft - target) < 2) { current.current = page; first.current = false; return }
    el.scrollTo({ left: target, behavior: first.current ? 'instant' as ScrollBehavior : 'smooth' })
    current.current = page
    first.current = false
  }, [page])

  const onScroll = () => {
    window.clearTimeout(settle.current)
    settle.current = window.setTimeout(() => {
      const el = ref.current
      if (!el || !el.clientWidth) return
      const next = Math.round(el.scrollLeft / el.clientWidth)
      if (next !== current.current) { current.current = next; onPageChange(next) }
    }, 90)
  }

  return <div ref={ref} onScroll={onScroll} className={`scrollbar-none flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain ${className}`}>
    {pages.map((item, index) => <div key={getKey(item)} className="w-full shrink-0 snap-start snap-always">{renderPage(item, index)}</div>)}
  </div>
}
