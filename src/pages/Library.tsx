import { Bookmark, RefreshCw, Search, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { exercises } from '../data/exercises'
import { bodyLabels, dbToExercise, loadExerciseDb, type DbExercise } from '../data/exerciseDb'
import type { AppData, Exercise } from '../types'
import { Card, Chip, PageHeader } from '../components/ui'

type BodyFilter = 'all' | 'favorite' | DbExercise['b']
const bodyFilters: BodyFilter[] = ['all', 'favorite', 'chest', 'back', 'shoulders', 'arms', 'legs', 'core', 'cardio']
const equipmentFilters = ['全部器械', '自重', '哑铃', '杠铃', '绳索', '器械', '弹力带', '壶铃', '史密斯机', '瑜伽球']
const curatedBody: Record<string, DbExercise['b']> = { 胸: 'chest', 背: 'back', 腿: 'legs', 肩: 'shoulders', 二头: 'arms', 三头: 'arms', 腹: 'core', 有氧: 'cardio' }
const PAGE = 40

export default function Library({ data, onDetail, onFavorite }: { data: AppData; onDetail: (exercise: Exercise) => void; onFavorite: (id: string) => void }) {
  const [query, setQuery] = useState('')
  const [body, setBody] = useState<BodyFilter>('all')
  const [equipment, setEquipment] = useState('全部器械')
  const [db, setDb] = useState<DbExercise[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [limit, setLimit] = useState(PAGE)

  useEffect(() => { loadExerciseDb().then(setDb).catch(() => setFailed(true)) }, [])
  useEffect(() => setLimit(PAGE), [query, body, equipment])

  const q = query.trim().toLowerCase()
  const favorites = data.favoriteExercises
  const curated = exercises.filter(e => (body === 'all' || (body === 'favorite' ? favorites.includes(e.id) : curatedBody[e.muscle] === body)) && (equipment === '全部器械' || e.equipment.includes(equipment)) && (!q || e.name.includes(q)))
  const results = useMemo(() => (db || []).filter(item =>
    (body === 'all' || (body === 'favorite' ? favorites.includes(`db-${item.i}`) : item.b === body)) &&
    (equipment === '全部器械' || item.q === equipment) &&
    (!q || item.n.includes(q) || item.e.includes(q) || item.t.includes(q))
  ), [db, body, equipment, q, favorites])
  const total = exercises.length + (db?.length ?? 0)

  return <div>
    <PageHeader title="动作库" subtitle={`${db ? total : exercises.length} 个动作 · 已收藏 ${favorites.length}`} />
    <label className="flex min-h-12 items-center gap-2 rounded-full bg-white px-4 shadow-soft"><Search size={18} className="text-black/35" /><input value={query} onChange={e => setQuery(e.target.value)} className="min-w-0 flex-1 bg-transparent text-sm outline-none" placeholder="搜索动作、肌群或英文名" />{query && <button onClick={() => setQuery('')} aria-label="清除搜索" className="grid h-7 w-7 place-items-center rounded-full bg-paper"><X size={14} /></button>}</label>
    <div className="scrollbar-none -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 sm:-mx-5 sm:px-5">{bodyFilters.map(item => <Chip key={item} active={body === item} onClick={() => setBody(item)}>{item === 'all' ? '全部' : item === 'favorite' ? '收藏' : bodyLabels[item]}</Chip>)}</div>
    <div className="scrollbar-none -mx-4 mt-2 flex gap-1.5 overflow-x-auto px-4 sm:-mx-5 sm:px-5">{equipmentFilters.map(item => <button key={item} onClick={() => setEquipment(item)} className={`min-h-8 shrink-0 rounded-full px-3 text-[11px] ${equipment === item ? 'bg-ember text-white' : 'bg-white/70 text-black/55'}`}>{item}</button>)}</div>

    {curated.length > 0 && <section className="mt-5"><h2 className="mb-2 text-sm text-black/45">常用动作 · 含建议重量</h2><div className="space-y-2.5">{curated.map(exercise => <Row key={exercise.id} name={exercise.name} meta={`${exercise.equipment} · ${exercise.difficulty} · 风险${exercise.risk}`} badge={exercise.muscle === '有氧' ? '氧' : exercise.muscle.slice(0, 1)} favorite={favorites.includes(exercise.id)} onOpen={() => onDetail(exercise)} onFavorite={() => onFavorite(exercise.id)} />)}</div></section>}

    <section className="mt-5">
      <h2 className="mb-2 text-sm text-black/45">{db ? `完整动作库 · ${results.length} 个` : '完整动作库'}</h2>
      {!db && !failed && <Card className="flex items-center justify-center gap-2 py-8 text-sm text-black/45"><RefreshCw size={16} className="animate-spin" /> 正在加载动作库</Card>}
      {failed && <Card className="py-8 text-center text-sm text-black/45">动作库加载失败，请检查网络后重新打开此页。</Card>}
      {db && <div className="space-y-2.5">{results.slice(0, limit).map(item => {
        const id = `db-${item.i}`
        return <Row key={item.i} name={item.n} meta={`${item.q} · ${item.t}`} sub={item.e} badge={bodyLabels[item.b]} favorite={favorites.includes(id)} onOpen={() => onDetail(dbToExercise(item, db))} onFavorite={() => onFavorite(id)} />
      })}</div>}
      {db && results.length > limit && <button onClick={() => setLimit(value => value + PAGE)} className="mt-3 min-h-12 w-full rounded-full bg-white text-sm shadow-soft">显示更多（还有 {results.length - limit} 个）</button>}
      {db && !results.length && !curated.length && <Card className="py-8 text-center text-sm text-black/45">{body === 'favorite' ? '还没有收藏动作，点动作右侧的书签即可收藏。' : '没有找到匹配的动作'}</Card>}
    </section>
  </div>
}

function Row({ name, meta, sub, badge, favorite, onOpen, onFavorite }: { name: string; meta: string; sub?: string; badge: string; favorite: boolean; onOpen: () => void; onFavorite: () => void }) {
  return <Card onClick={onOpen} className="flex items-center gap-3 !p-3 !pl-4">
    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-paper text-sm">{badge}</span>
    <span className="min-w-0 flex-1"><strong className="block truncate font-medium">{name}</strong><small className="block truncate text-black/45">{meta}</small>{sub && <small className="block truncate text-[10px] text-black/30">{sub}</small>}</span>
    <button onClick={e => { e.stopPropagation(); onFavorite() }} title="收藏" aria-label="收藏" className="grid h-10 w-10 shrink-0 place-items-center"><Bookmark size={19} className={favorite ? 'fill-ember text-ember' : 'text-black/25'} /></button>
  </Card>
}
