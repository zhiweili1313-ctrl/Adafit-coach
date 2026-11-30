import { Apple, BarChart3, BookOpen, Dumbbell, House } from 'lucide-react'
import type { Tab } from '../types'

const items: { id: Tab; label: string; icon: typeof House }[] = [
  { id: 'home', label: '首页', icon: House },
  { id: 'workout', label: '训练', icon: Dumbbell },
  { id: 'nutrition', label: '饮食', icon: Apple },
  { id: 'progress', label: '进度', icon: BarChart3 },
  { id: 'library', label: '动作库', icon: BookOpen }
]

export default function BottomNav({ tab, onChange }: { tab: Tab; onChange: (tab: Tab) => void }) {
  return <div className="pointer-events-none fixed bottom-0 left-1/2 z-40 w-full max-w-[min(430px,100dvw)] -translate-x-1/2 px-4 pb-[max(.75rem,env(safe-area-inset-bottom))]">
    <nav className="pointer-events-auto flex items-center justify-between gap-1 rounded-full bg-white/95 p-1.5 shadow-float backdrop-blur">
      {items.map(item => {
        const Icon = item.icon
        const active = tab === item.id
        return <button key={item.id} onClick={() => onChange(item.id)} aria-label={item.label} aria-current={active ? 'page' : undefined} className={`flex h-12 items-center justify-center gap-2 rounded-full transition-all ${active ? 'flex-[1.9] bg-ink px-4 text-white' : 'flex-1 text-black/55'}`}>
          <Icon size={20} strokeWidth={active ? 2.2 : 1.8} />
          {active && <span className="whitespace-nowrap text-sm font-medium">{item.label}</span>}
        </button>
      })}
    </nav>
  </div>
}
