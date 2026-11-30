import type { DayView } from '../services/schedule'

/**
 * One calendar day: an orange progress ring that fills as the day's goal is done,
 * solid orange once the goal is reached. The dot underneath turns orange when
 * anything was recorded that day.
 */
export function DayCircle({ day, size = 40, selected = false }: { day: DayView; size?: number; selected?: boolean }) {
  const stroke = 3
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const progress = day.completed ? 1 : day.progress ?? 0
  const fill = day.completed ? 'bg-ember text-white'
    : selected ? 'bg-ink text-white'
    : day.hasRecord ? 'bg-ember-soft text-ember'
    : day.kind === 'future' ? (day.isRest ? 'bg-transparent text-black/35' : 'bg-white text-ink')
    : day.kind === 'today' ? 'bg-white text-ink'
    : 'bg-white/60 text-black/30'
  return <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
    <span className={`tabular grid place-items-center rounded-full text-sm font-medium ${fill} ${day.kind === 'today' && !selected ? 'ring-2 ring-ink ring-offset-2 ring-offset-paper' : ''} ${day.kind === 'future' && day.isRest && !selected ? 'ring-1 ring-black/10' : ''}`} style={{ width: size - stroke * 2 - 2, height: size - stroke * 2 - 2 }}>{Number(day.date.slice(-2))}</span>
    {progress > 0 && !day.completed && <svg width={size} height={size} className="pointer-events-none absolute inset-0 -rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#f15a22" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - progress)} />
    </svg>}
  </span>
}

export function DayDot({ day }: { day: DayView }) {
  const color = day.hasRecord ? 'bg-ember' : day.kind === 'future' && !day.isRest ? 'bg-black/25' : 'bg-transparent'
  return <i className={`block h-1.5 w-1.5 rounded-full ${color}`} />
}

export function DayLegend() {
  return <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[10px] text-black/45">
    <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-full bg-ember" />完成目标</span>
    <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-full border-2 border-ember bg-ember-soft" />完成一部分</span>
    <span className="flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-full bg-ember" />有记录</span>
    <span className="flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-full bg-black/25" />计划训练</span>
  </div>
}
