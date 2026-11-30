import { Bookmark, Search } from 'lucide-react'
import { useState } from 'react'
import { exercises } from '../data/exercises'
import type { AppData, Exercise } from '../types'
import { Card, Chip, PageHeader } from '../components/ui'

const filters = ['全部', '收藏', '胸', '背', '腿', '肩', '二头', '三头', '腹', '有氧']

export default function Library({ data, onDetail, onFavorite }: { data: AppData; onDetail: (exercise: Exercise) => void; onFavorite: (id: string) => void }) {
  const [query, setQuery] = useState('')
  const [muscle, setMuscle] = useState('全部')
  const filtered = exercises.filter(e => (muscle === '全部' || (muscle === '收藏' ? data.favoriteExercises.includes(e.id) : e.muscle === muscle)) && e.name.includes(query.trim()))
  return <div>
    <PageHeader title="动作库" subtitle={`${exercises.length} 个基础动作 · 已收藏 ${data.favoriteExercises.length}`} />
    <label className="flex min-h-12 items-center gap-2 rounded-full bg-white px-4 shadow-soft"><Search size={18} className="text-black/35" /><input value={query} onChange={e => setQuery(e.target.value)} className="min-w-0 flex-1 bg-transparent text-sm outline-none" placeholder="搜索动作" /></label>
    <div className="scrollbar-none -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-5 sm:px-5">{filters.map(item => <Chip key={item} active={muscle === item} onClick={() => setMuscle(item)}>{item}</Chip>)}</div>
    <div className="mt-4 space-y-2.5">{filtered.map(exercise => <Card key={exercise.id} onClick={() => onDetail(exercise)} className="flex items-center gap-3 !p-3 !pl-4">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-paper text-base">{exercise.muscle === '有氧' ? '氧' : exercise.muscle.slice(0, 1)}</span>
      <span className="min-w-0 flex-1"><strong className="block font-medium">{exercise.name}</strong><small className="text-black/45">{exercise.equipment} · {exercise.difficulty} · 风险{exercise.risk}</small></span>
      <button onClick={e => { e.stopPropagation(); onFavorite(exercise.id) }} title="收藏" aria-label="收藏" className="grid h-10 w-10 place-items-center"><Bookmark size={19} className={data.favoriteExercises.includes(exercise.id) ? 'fill-ember text-ember' : 'text-black/25'} /></button>
    </Card>)}</div>
    {!filtered.length && <Card className="mt-4 py-8 text-center text-sm text-black/45">{muscle === '收藏' ? '还没有收藏动作，点动作右侧的书签即可收藏。' : '没有找到匹配的动作'}</Card>}
  </div>
}
