import { getLang, t, tv } from '../i18n'
import { Bookmark, Info, RefreshCw, Search, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { exercises } from '../data/exercises'
import { bodyLabels, dbToExercise, loadExerciseDb, mediaAttribution, mediaBase, mediaFor, photoCredit, thumbFor, type DbExercise } from '../data/exerciseDb'
import ExerciseThumb from '../components/ExerciseThumb'
import type { AppData, Exercise } from '../types'
import { Card, Chip, PageHeader } from '../components/ui'

type BodyFilter = 'all' | 'favorite' | DbExercise['b']
const bodyFilters: BodyFilter[] = ['all', 'favorite', 'chest', 'back', 'shoulders', 'arms', 'legs', 'core', 'cardio']
const equipmentFilters = ['全部器械', '自重', '哑铃', '杠铃', '绳索', '器械', '弹力带', '壶铃', '史密斯机', '瑜伽球']
const curatedBody: Record<string, DbExercise['b']> = { 胸: 'chest', 背: 'back', 腿: 'legs', 肩: 'shoulders', 二头: 'arms', 三头: 'arms', 腹: 'core', 有氧: 'cardio' }
const PAGE = 40
const bodyOrder: DbExercise['b'][] = ['chest', 'back', 'shoulders', 'arms', 'legs', 'core', 'cardio', 'other']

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
  const curated = exercises.filter(e => (body === 'all' || (body === 'favorite' ? favorites.includes(e.id) : curatedBody[e.muscle] === body)) && (equipment === '全部器械' || e.equipment.includes(equipment)) && (!q || e.name.includes(q) || tv(e.name).toLowerCase().includes(q)))
  const results = useMemo(() => (db || []).filter(item =>
    (body === 'all' || (body === 'favorite' ? favorites.includes(`db-${item.i}`) : item.b === body)) &&
    (equipment === '全部器械' || item.q === equipment) &&
    (!q || item.n.toLowerCase().includes(q) || item.e.includes(q) || item.t.includes(q) || tv(item.t).toLowerCase().includes(q))
  ).sort((a, b) => body === 'all' && !q ? bodyOrder.indexOf(a.b) - bodyOrder.indexOf(b.b) : 0), [db, body, equipment, q, favorites])
  const total = exercises.length + (db?.length ?? 0)
  // favourites can point at entries removed from the library; count only ones that still exist
  const savedCount = favorites.filter(id => !id.startsWith('db-') || !db || db.some(item => `db-${item.i}` === id)).length

  return <div>
    <PageHeader title={t('动作库')} subtitle={t('{n} 个动作 · 已收藏 {f}', { n: db ? total : exercises.length, f: savedCount })} />
    <label className="flex min-h-12 items-center gap-2 rounded-full bg-white px-4 shadow-soft"><Search size={18} className="text-black/35" /><input value={query} onChange={e => setQuery(e.target.value)} className="min-w-0 flex-1 bg-transparent text-sm outline-none" placeholder={t('搜索动作、肌群或英文名')} />{query && <button onClick={() => setQuery('')} aria-label={t('清除搜索')} className="grid h-7 w-7 place-items-center rounded-full bg-paper"><X size={14} /></button>}</label>
    <div className="scrollbar-none -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 sm:-mx-5 sm:px-5">{bodyFilters.map(item => <Chip key={item} active={body === item} onClick={() => setBody(item)}>{item === 'all' ? t('全部') : item === 'favorite' ? t('收藏') : t(bodyLabels[item])}</Chip>)}</div>
    <div className="scrollbar-none -mx-4 mt-2 flex gap-1.5 overflow-x-auto px-4 sm:-mx-5 sm:px-5">{equipmentFilters.map(item => <button key={item} onClick={() => setEquipment(item)} className={`min-h-8 shrink-0 rounded-full px-3 text-[11px] ${equipment === item ? 'bg-ember text-white' : 'bg-white/70 text-black/55'}`}>{t(item)}</button>)}</div>

    {curated.length > 0 && <section className="mt-5"><h2 className="mb-2 text-sm text-black/45">{t('常用动作 · 含建议重量')}</h2><div className="space-y-2.5">{curated.map(exercise => <Row key={exercise.id} image={mediaFor(exercise).image} name={tv(exercise.name)} meta={`${tv(exercise.equipment)} · ${tv(exercise.difficulty)} · ${t('风险')}${tv(exercise.risk)}`} muscle={exercise.muscle} equipment={exercise.equipment} favorite={favorites.includes(exercise.id)} onOpen={() => onDetail(exercise)} onFavorite={() => onFavorite(exercise.id)} />)}</div></section>}

    <section className="mt-5">
      <h2 className="mb-2 text-sm text-black/45">{db ? t('完整动作库 · {n} 个', { n: results.length }) : t('完整动作库')}</h2>
      {!db && !failed && <Card className="flex items-center justify-center gap-2 py-8 text-sm text-black/45"><RefreshCw size={16} className="animate-spin" /> {t('正在加载动作库')}</Card>}
      {failed && <Card className="py-8 text-center text-sm text-black/45">{t('动作库加载失败，请检查网络后重新打开此页。')}</Card>}
      {db && <div className="space-y-2.5">{results.slice(0, limit).map((item, index, shown) => {
        const id = `db-${item.i}`
        const header = body === 'all' && !q && (index === 0 || shown[index - 1].b !== item.b)
        return <div key={item.i}>
          {header && <h3 className="mb-2 mt-4 px-1 text-xs font-medium text-black/45">{t(bodyLabels[item.b])}</h3>}
          <Row name={item.n} meta={`${tv(item.q)} · ${tv(item.t)}`} sub={getLang() === 'en' ? undefined : item.e} muscle={bodyLabels[item.b]} equipment={item.q} image={thumbFor(item)} favorite={favorites.includes(id)} onOpen={() => onDetail(dbToExercise(item, db))} onFavorite={() => onFavorite(id)} />
        </div>
      })}</div>}
      {db && <p className="mt-3 text-center text-[10px] text-black/35">{t('动作图片')} {mediaBase ? mediaAttribution : photoCredit}</p>}
      {db && results.length > limit && <button onClick={() => setLimit(value => value + PAGE)} className="mt-3 min-h-12 w-full rounded-full bg-white text-sm shadow-soft">{t('显示更多（还有')} {results.length - limit} {t('个）')}</button>}
      {db && !results.length && !curated.length && <Card className="py-8 text-center text-sm text-black/45">{body === 'favorite' ? t('还没有收藏动作，点动作右侧的书签即可收藏。') : t('没有找到匹配的动作')}</Card>}
    </section>
  </div>
}

function Row({ name, meta, sub, muscle, equipment, image, favorite, onOpen, onFavorite }: { name: string; meta: string; sub?: string; muscle: string; equipment: string; image?: string; favorite: boolean; onOpen: () => void; onFavorite: () => void }) {
  return <div onClick={onOpen} className="flex cursor-pointer items-center gap-3 rounded-[22px] bg-white p-1.5 pr-2 shadow-soft active:scale-[.99]">
    <ExerciseThumb name={name} muscle={muscle} equipment={equipment} image={image} size={68} className="rounded-[18px]" />
    <span className="min-w-0 flex-1 py-1"><strong className="block truncate font-medium">{name}</strong><small className="block truncate text-black/45">{meta}</small>{sub && <small className="block truncate text-[10px] text-black/30">{sub}</small>}</span>
    <button onClick={e => { e.stopPropagation(); onFavorite() }} title={t('收藏')} aria-label={t('收藏')} className="grid h-9 w-9 shrink-0 place-items-center"><Bookmark size={18} className={favorite ? 'fill-ember text-ember' : 'text-black/25'} /></button>
    <button onClick={e => { e.stopPropagation(); onOpen() }} title={t('动作详情')} aria-label={t('动作详情')} className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-black/15"><Info size={16} className="text-black/55" /></button>
  </div>
}
