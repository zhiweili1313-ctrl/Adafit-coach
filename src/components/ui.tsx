import { t, tv } from '../i18n'
import type { ReactNode } from 'react'
import { ChevronRight, X } from 'lucide-react'

export function Card({ children, className = '', onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  return <section onClick={onClick} className={`rounded-[26px] bg-white p-5 shadow-soft ${onClick ? 'cursor-pointer transition active:scale-[.99]' : ''} ${className}`}>{children}</section>
}

export function ProgressBar({ value, color = 'bg-ink', track = 'bg-black/[.07]' }: { value: number; color?: string; track?: string }) {
  return <div className={`h-1.5 overflow-hidden rounded-full ${track}`}><div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} /></div>
}

export function Metric({ label, value, target, unit, color = 'bg-ink', dark = false }: { label: string; value: number; target: number; unit: string; color?: string; dark?: boolean }) {
  const percent = target ? Math.round(value / target * 100) : 0
  return <div>
    <div className="mb-2 flex min-w-0 items-end justify-between gap-3">
      <span className={`shrink-0 text-xs ${dark ? 'text-white/60' : 'text-black/50'}`}>{label}</span>
      <span className="tabular min-w-0 text-right text-sm font-medium"><span className="break-all">{value}</span><span className={`ml-1 ${dark ? 'text-white/45' : 'text-black/35'}`}>/ {target}{unit}</span></span>
    </div>
    <ProgressBar value={percent} color={color} track={dark ? 'bg-white/15' : 'bg-black/[.07]'} />
  </div>
}

/** Circular progress ring, used for calories. */
export function Ring({ value, size = 112, stroke = 10, color = '#f15a22', children }: { value: number; size?: number; stroke?: number; color?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = Math.min(100, Math.max(0, value))
  return <div className="relative grid place-items-center" style={{ width: size, height: size }}>
    <svg width={size} height={size} className="-rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(0,0,0,.07)" strokeWidth={stroke} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} className="transition-all duration-500" />
    </svg>
    <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
  </div>
}

/** Small rounded vertical bars, like the "weekly goal" chart. `values` are 0..1, null means no data. */
export function MiniBars({ values, labels, highlight, height = 56 }: { values: (number | null)[]; labels?: string[]; highlight?: number; height?: number }) {
  return <div>
    <div className="flex items-end justify-between gap-1.5" style={{ height }}>
      {values.map((value, index) => <div key={index} className="flex h-full flex-1 items-end">
        <div className={`w-full rounded-full ${value === null ? 'bg-black/[.06]' : index === highlight ? 'bg-ember' : 'bg-ember/70'}`} style={{ height: `${value === null ? 14 : Math.max(14, value * 100)}%` }} />
      </div>)}
    </div>
    {labels && <div className="mt-1.5 flex justify-between gap-1.5">{labels.map((label, index) => <span key={index} className={`flex-1 text-center text-[10px] ${index === highlight ? 'font-semibold text-ink' : 'text-black/35'}`}>{label}</span>)}</div>}
  </div>
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return <header className="mb-5 flex items-end justify-between gap-3 pt-2">
    <div className="min-w-0"><h1 className="text-[34px] font-normal leading-tight tracking-tight">{title}</h1>{subtitle && <p className="mt-1 text-sm text-black/45">{subtitle}</p>}</div>
    {action}
  </header>
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return <div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-lg font-medium">{children}</h2>{action}</div>
}

export function IconButton({ children, onClick, title, dark = false, className = '' }: { children: ReactNode; onClick?: () => void; title: string; dark?: boolean; className?: string }) {
  return <button onClick={onClick} title={title} aria-label={title} className={`grid h-12 w-12 shrink-0 place-items-center rounded-full transition active:scale-95 ${dark ? 'bg-ink text-white' : 'bg-white text-ink shadow-soft'} ${className}`}>{children}</button>
}

export function Chip({ active, children, onClick }: { active: boolean; children: ReactNode; onClick: () => void }) {
  return <button onClick={onClick} className={`min-h-9 shrink-0 rounded-full border px-4 text-xs font-medium transition ${active ? 'border-ink bg-ink text-white' : 'border-black/15 bg-transparent text-ink'}`}>{children}</button>
}

export function StatusPill({ tone, children }: { tone: 'done' | 'planned' | 'rest' | 'warn' | 'todo'; children: ReactNode }) {
  const styles = {
    done: 'bg-ink text-white',
    planned: 'bg-black/[.05] text-ink',
    rest: 'bg-black/[.05] text-black/45',
    warn: 'bg-ember text-white',
    todo: 'bg-ember-soft text-ember'
  }[tone]
  const dot = tone === 'planned' ? 'bg-[#8fbf7a]' : tone === 'rest' ? 'bg-black/25' : tone === 'todo' ? 'bg-ember' : ''
  return <span className={`inline-flex min-h-7 items-center gap-1.5 rounded-full px-3 text-xs font-medium ${styles}`}>{dot && <i className={`h-1.5 w-1.5 rounded-full ${dot}`} />}{children}</span>
}

export function ListButton({ icon, label, hint, onClick }: { icon: ReactNode; label: string; hint?: string; onClick?: () => void }) {
  return <button onClick={onClick} className="flex min-h-14 w-full items-center gap-3 border-b border-black/6 py-3 text-left last:border-0">
    <span className="grid h-9 w-9 place-items-center rounded-full bg-paper">{icon}</span>
    <span className="min-w-0 flex-1"><strong className="block text-sm font-medium">{label}</strong>{hint && <small className="block truncate text-black/45">{hint}</small>}</span>
    <ChevronRight size={18} className="text-black/25" />
  </button>
}

export function Segmented<T extends string>({ options, value, onChange }: { options: T[]; value: T; onChange: (value: T) => void }) {
  return <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-full bg-black/[.05] p-1">
    {options.map(option => <button key={option} onClick={() => onChange(option)} className={`min-h-10 rounded-full px-2 text-xs font-medium transition ${value === option ? 'bg-white text-ink shadow-sm' : 'text-black/45'}`}>{tv(option)}</button>)}
  </div>
}

export function Modal({ title, children, onClose, action }: { title: string; children: ReactNode; onClose: () => void; action?: ReactNode }) {
  return <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 p-0 backdrop-blur-[2px] sm:items-center sm:p-4" onMouseDown={onClose}>
    <div className="max-h-[92dvh] w-full max-w-[min(430px,100dvw)] overflow-y-auto rounded-t-[32px] bg-paper px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 sm:rounded-[32px]" onMouseDown={e => e.stopPropagation()}>
      <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-black/15 sm:hidden" />
      <div className="mb-5 flex items-center justify-between gap-3"><h2 className="min-w-0 text-2xl font-normal tracking-tight">{title}</h2><div className="flex shrink-0 items-center gap-2">{action}<button onClick={onClose} aria-label={t('关闭')} className="grid h-10 w-10 place-items-center rounded-full bg-white shadow-soft"><X size={18} /></button></div></div>
      {children}
    </div>
  </div>
}

export const fieldClass = 'mt-1 min-h-12 w-full rounded-2xl border border-black/[.08] bg-white px-4 text-sm font-normal outline-none transition focus:border-ink'
export const primaryButton = 'min-h-12 rounded-full bg-ink px-5 font-medium text-white transition active:scale-[.98] disabled:opacity-40'
export const secondaryButton = 'min-h-11 rounded-full border border-black/10 bg-white px-4 text-sm font-medium transition active:scale-[.98]'

export function Avatar({ name, src, size = 56, className = '' }: { name: string; src?: string; size?: number; className?: string }) {
  return src
    ? <img src={src} alt={name} width={size} height={size} className={`shrink-0 rounded-full object-cover ${className}`} style={{ width: size, height: size }} />
    : <span className={`grid shrink-0 place-items-center rounded-full bg-ember font-medium text-white ${className}`} style={{ width: size, height: size, fontSize: size * .4 }}>{name.slice(0, 1) || t('我')}</span>
}
