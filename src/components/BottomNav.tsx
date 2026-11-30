import { t } from '../i18n'
import { Apple, BarChart3, BookOpen, Bot, Dumbbell, House } from 'lucide-react'
import type { Tab } from '../types'

const items: { id: Tab; label: string; icon: typeof House }[] = [
  { id: 'home', label: '首页', icon: House },
  { id: 'workout', label: '训练', icon: Dumbbell },
  { id: 'nutrition', label: '饮食', icon: Apple },
  { id: 'progress', label: '进度', icon: BarChart3 },
  { id: 'library', label: '动作库', icon: BookOpen }
]

/** Bottom bar: page tabs in a pill + the AI coach button beside it, on a solid fade so content never sits half-hidden under it. */
export default function BottomNav({ tab, onChange, onCoach }: { tab: Tab; onChange: (tab: Tab) => void; onCoach: () => void }) {
  return <div className="fixed bottom-0 left-1/2 z-40 w-full max-w-[min(430px,100dvw)] -translate-x-1/2 bg-gradient-to-t from-paper from-60% to-paper/0 px-3 pb-[max(.6rem,env(safe-area-inset-bottom))] pt-5">
    <div className="flex items-center gap-2">
      <nav className="flex min-w-0 flex-1 items-center justify-between gap-0.5 rounded-full bg-white p-1.5 shadow-float">
        {items.map(item => {
          const Icon = item.icon
          const active = tab === item.id
          return <button key={item.id} onClick={() => onChange(item.id)} aria-label={t(item.label)} aria-current={active ? 'page' : undefined} className={`flex h-11 min-w-0 items-center justify-center gap-1.5 rounded-full transition-all ${active ? 'flex-[2] bg-ink px-3 text-white' : 'flex-1 text-black/55'}`}>
            <Icon size={19} strokeWidth={active ? 2.2 : 1.8} className="shrink-0" />
            {active && <span className="truncate text-[13px] font-medium">{t(item.label)}</span>}
          </button>
        })}
      </nav>
      <button onClick={onCoach} title={t('AI 教练')} aria-label={t('打开 AI 教练')} className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-ember text-white shadow-[0_10px_24px_rgba(241,90,34,.35)] active:scale-95"><Bot size={23} /></button>
    </div>
  </div>
}
