import { t, tv } from '../i18n'
import { useMemo, useRef, useState } from 'react'
import type { ReactNode, TouchEvent } from 'react'
import { Activity, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Droplets, Dumbbell, Moon, Plus, Sparkles, Sun, Utensils, X } from 'lucide-react'
import type { AppData } from '../types'
import { addLocalMonths, formatLocalDate, localDateString, parseLocalDate, startOfLocalMonth } from '../services/dateUtils'
import { dayView, shortTrainingLabel, weekDates, weekIndexOf, weekStarts, type DayView } from '../services/schedule'
import WeekPager from './WeekPager'
import TapButton from './TapButton'
import { StatusPill } from './ui'
import { DayCircle, DayDot, DayLegend } from './DayCircle'

/**
 * Full-screen schedule: week strip + month toggle on top, a day timeline below.
 * Replaces the old "训练计划日历" modal; same data, same AI 重新安排 action.
 */
export default function Schedule({ data, initialDate, loading, onRegenerate, onClose, onAddMeal, onOpenWorkout, onCheckin, onWater }: { data: AppData; initialDate?: string; loading: boolean; onRegenerate: () => void; onClose: () => void; onAddMeal: (meal: string) => void; onOpenWorkout: () => void; onCheckin: () => void; onWater: () => void }) {
  const today = localDateString()
  const [selectedDate, setSelectedDate] = useState(initialDate || today)
  const [monthOpen, setMonthOpen] = useState(false)
  const [viewMonth, setViewMonth] = useState(startOfLocalMonth(parseLocalDate(initialDate || today)))
  const selectedDay = parseLocalDate(selectedDate)
  const historyDates = (data.dailyHistory || []).map(entry => entry.date)
  const weeks = useMemo(() => weekStarts(8, 8, [...historyDates.slice(-1), selectedDate]), [historyDates.length, selectedDate]) // eslint-disable-line react-hooks/exhaustive-deps
  const weekPage = weekIndexOf(weeks, selectedDate)
  const visibleWeek = weekDates(weeks[weekPage])
  const touchX = useRef<number | null>(null)
  const day = dayView(data, selectedDay)

  const shiftWeek = (days: number) => {
    const next = new Date(selectedDay)
    next.setDate(next.getDate() + days)
    setSelectedDate(localDateString(next))
    setViewMonth(startOfLocalMonth(next))
  }
  const pick = (date: string) => { setSelectedDate(date); setViewMonth(startOfLocalMonth(parseLocalDate(date))) }
  const onWeekSwipe = (page: number) => shiftWeek((page - weekPage) * 7)
  const monthSwipe = { onTouchStart: (event: TouchEvent) => { touchX.current = event.touches[0].clientX }, onTouchEnd: (event: TouchEvent) => { if (touchX.current === null) return; const dx = event.changedTouches[0].clientX - touchX.current; touchX.current = null; if (Math.abs(dx) > 50) setViewMonth(addLocalMonths(viewMonth, dx < 0 ? 1 : -1)) } }
  const rangeLabel = `${formatLocalDate(visibleWeek[0], { month: 'numeric', day: 'numeric' })} – ${formatLocalDate(visibleWeek[6], { month: 'numeric', day: 'numeric' })}`

  const monthStart = startOfLocalMonth(viewMonth)
  const gridStart = new Date(monthStart)
  gridStart.setDate(monthStart.getDate() - ((monthStart.getDay() + 6) % 7))
  const monthDays = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart)
    date.setDate(gridStart.getDate() + index)
    return { view: dayView(data, date), inMonth: date.getMonth() === viewMonth.getMonth() }
  })

  return <div className="fixed inset-0 z-50 flex justify-center bg-black/35 backdrop-blur-[2px]" onMouseDown={onClose}>
    <div className="flex h-dvh w-full max-w-[min(430px,100dvw)] flex-col overflow-hidden bg-paper" onMouseDown={event => event.stopPropagation()}>
      <div className="shrink-0 px-4 pb-3 pt-[max(1rem,env(safe-area-inset-top))] sm:px-5">
        <div className="flex items-center gap-2">
          <button onClick={onClose} aria-label={t('关闭日程')} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white shadow-soft"><X size={18} /></button>
          <h2 className="min-w-0 flex-1 text-[30px] font-normal tracking-tight">{t('日程')}</h2>
          <button onClick={() => setMonthOpen(value => !value)} className={`flex h-12 shrink-0 items-center gap-2 rounded-full px-4 text-sm shadow-soft ${monthOpen ? 'bg-ink text-white' : 'bg-white'}`}><CalendarDays size={16} />{formatLocalDate(viewMonth, { year: 'numeric', month: 'short' })}</button>
          <button disabled={loading} onClick={onRegenerate} title={t('AI 重新安排未来 7 天')} aria-label={t('AI 重新安排未来 7 天')} className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-ink text-white disabled:opacity-60"><Sparkles size={19} className={loading ? 'animate-pulse' : ''} /></button>
        </div>

        {monthOpen ? <div className="mt-4 rounded-[26px] bg-white p-3 shadow-soft" {...monthSwipe}>
          <div className="mb-2 flex items-center justify-between"><button onClick={() => setViewMonth(addLocalMonths(viewMonth, -1))} aria-label={t('上个月')} className="grid h-9 w-9 place-items-center rounded-full bg-paper"><ChevronLeft size={16} /></button><strong className="text-sm font-medium">{formatLocalDate(viewMonth, { year: 'numeric', month: 'long' })}</strong><button onClick={() => setViewMonth(addLocalMonths(viewMonth, 1))} aria-label={t('下个月')} className="grid h-9 w-9 place-items-center rounded-full bg-paper"><ChevronRight size={16} /></button></div>
          <div className="grid grid-cols-7 gap-1 text-center text-[10px] text-black/35">{['一', '二', '三', '四', '五', '六', '日'].map(label => <span key={label}>{t(label)}</span>)}</div>
          <div className="mt-1 grid grid-cols-7 gap-y-1.5">{monthDays.map(({ view, inMonth }) => {
            const active = view.date === selectedDate
            return <TapButton key={view.date} onTap={() => { pick(view.date); setMonthOpen(false) }} className={`flex flex-col items-center gap-0.5 ${!inMonth ? 'opacity-30' : ''}`}>
              <DayCircle day={view} size={38} selected={active} />
              <DayDot day={view} />
            </TapButton>
          })}</div>
          <div className="mt-3"><DayLegend /></div>
        </div> : <>
          <div className="mt-4 flex items-center justify-between text-xs text-black/45"><button onClick={() => shiftWeek(-7)} aria-label={t('上一周')} className="grid h-8 w-8 place-items-center rounded-full"><ChevronLeft size={16} /></button><span className="flex items-center gap-2"><span className="tabular">{rangeLabel}</span>{selectedDate !== today && <button onClick={() => pick(today)} className="h-7 rounded-full bg-white px-3 text-ink shadow-soft">{t('回到今天')}</button>}</span><button onClick={() => shiftWeek(7)} aria-label={t('下一周')} className="grid h-8 w-8 place-items-center rounded-full"><ChevronRight size={16} /></button></div>
          <WeekPager className="-mx-1 mt-1" pages={weeks} page={weekPage} onPageChange={onWeekSwipe} getKey={monday => localDateString(monday)} renderPage={monday => <div className="grid grid-cols-7 gap-1.5 px-1 py-1">{weekDates(monday).map(date => dayView(data, date)).map(view => {
            const active = view.date === selectedDate
            const tone = active ? 'bg-ink text-white' : view.completed ? 'bg-ember text-white' : view.hasRecord ? 'bg-ember-soft text-ink' : 'bg-white text-ink'
            const progress = view.completed ? 1 : view.progress ?? 0
            return <TapButton key={view.date} onTap={() => pick(view.date)} className={`relative flex flex-col items-center overflow-hidden rounded-[20px] border px-0.5 pb-3 pt-2.5 transition ${tone} ${view.kind === 'today' && !active ? 'border-ink' : 'border-black/[.06]'}`}>
              <span className={`text-[11px] ${active || view.completed ? 'text-white/70' : 'text-black/40'}`}>{view.weekday.replace('周', '').replace(/\.$/, '')}</span>
              <span className="tabular mt-0.5 text-xl font-normal leading-tight">{Number(view.date.slice(-2))}</span>
              <span className={`mt-0.5 max-w-full truncate text-[10px] ${active ? 'text-[#ffb08a]' : view.completed ? 'text-white/85' : view.hasRecord ? 'text-ember' : 'text-black/40'}`}>{subLabel(view)}</span>
              {progress > 0 && <span className="absolute inset-x-2 bottom-1.5 h-1 overflow-hidden rounded-full bg-black/10"><span className={`block h-full rounded-full ${view.completed ? 'bg-white' : 'bg-ember'}`} style={{ width: `${progress * 100}%` }} /></span>}
            </TapButton>
          })}</div>} />
          <p className="mt-1 text-center text-[10px] text-black/30">{t('左右滑动切换周')}</p>
          <div className="mt-3"><DayLegend /></div>
        </>}
      </div>

      <div key={selectedDate} className="min-h-0 flex-1 overflow-y-auto px-4 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-5">
        <DaySummary day={day} onCheckin={onCheckin} onAddMeal={onAddMeal} onOpenWorkout={onOpenWorkout} onWater={onWater} water={data.checkin.waterMl} />
        <Timeline data={data} day={day} onAddMeal={onAddMeal} onOpenWorkout={onOpenWorkout} onCheckin={onCheckin} />
      </div>
    </div>
  </div>
}

function subLabel(view: DayView) {
  if (view.kind === 'today') return view.completed ? t('已达成') : view.workoutFinished ? t('已训练') : view.score ? t('{n}分', { n: view.score }) : t('今天')
  if (view.kind === 'past') return view.completed ? t('已达成') : view.workoutFinished ? t('已训练') : view.score !== null ? t('{n}分', { n: view.score }) : t('无记录')
  return view.isRest ? t('休息') : t(shortTrainingLabel(view.schedule?.trainingType))
}

function DaySummary({ day, onCheckin, onAddMeal, onOpenWorkout, onWater, water }: { day: DayView; onCheckin: () => void; onAddMeal: (meal: string) => void; onOpenWorkout: () => void; onWater: () => void; water: number }) {
  const calories = day.foods.reduce((sum, food) => sum + food.calories, 0)
  const protein = day.foods.reduce((sum, food) => sum + food.protein, 0)
  const plan = day.plan
  const score = day.score
  const focus = day.kind === 'past' && !day.hasRecord ? t('这天没有记录') : tv(plan?.focus || day.schedule?.focus || '暂无安排')
  const status = day.completed ? <StatusPill tone="warn">{t('完成目标')}</StatusPill>
    : day.hasRecord ? <StatusPill tone="todo">{t('完成')} {score ?? 0}%</StatusPill>
    : day.isRest ? <StatusPill tone="rest">{t('休息')}</StatusPill>
    : day.kind === 'past' ? <StatusPill tone="rest">{t('无记录')}</StatusPill>
    : <StatusPill tone="planned">{t('计划训练')}</StatusPill>
  return <section className="mt-1 rounded-[26px] bg-white p-5 shadow-soft">
    <div className="flex items-start justify-between gap-3"><div className="min-w-0"><small className="text-black/45">{formatLocalDate(parseLocalDate(day.date), { month: 'long', day: 'numeric', weekday: 'long' })}</small><h3 className="mt-0.5 truncate text-xl font-normal">{focus}</h3></div>{status}</div>
    <div className="mt-4 grid grid-cols-3 gap-2 text-center">
      <Stat label="力量" value={day.workoutFinished ? (day.workoutMs ? t('{n}分钟', { n: Math.max(1, Math.round(day.workoutMs / 60000)) }) : t('已完成')) : day.kind === 'past' && !plan ? '—' : plan ? `${day.completedExercises.length}/${plan.exercises.length}` : day.schedule && !day.isRest ? t('{n}分钟', { n: day.schedule.duration }) : '—'} />
      <Stat label="有氧" value={day.kind === 'past' && !plan ? '—' : plan ? (plan.cardio.enabled ? (day.completedCardio ? t('已完成') : t('{n}分钟', { n: plan.cardio.duration })) : t('无')) : day.schedule?.cardioMinutes ? t('{n}分钟', { n: day.schedule.cardioMinutes }) : t('无')} />
      <Stat label="评分" value={score !== null ? String(score) : '—'} />
    </div>
    {(day.kind !== 'future' || day.foods.length > 0) && <p className="tabular mt-3 text-xs text-black/45">{t('饮食')} {day.foods.length ? t('{c} kcal · 蛋白质 {p}g', { c: calories, p: protein }) : t('暂无记录')}{day.checkin ? t(' · 饮水 {n}ml', { n: day.checkin.waterMl }) : ''}</p>}
    {day.kind !== 'future' && day.progress !== null && <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-black/[.06]"><div className="h-full rounded-full bg-ember transition-all" style={{ width: `${(day.completed ? 1 : day.progress) * 100}%` }} /></div>}
    {day.kind === 'today' && <div className="mt-4 grid grid-cols-4 gap-2">
      <QuickAction label="自评" onClick={onCheckin}><Sun size={18} /></QuickAction>
      <QuickAction label="记一餐" onClick={() => onAddMeal('')}><Utensils size={18} /></QuickAction>
      <QuickAction label="训练" onClick={onOpenWorkout}><Dumbbell size={18} /></QuickAction>
      <QuickAction label={t('喝水 {n}', { n: water })} onClick={onWater}><Droplets size={18} /></QuickAction>
    </div>}
  </section>
}

function QuickAction({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return <button onClick={onClick} className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl bg-paper text-[11px] text-black/65 active:scale-95"><span className="text-ink">{children}</span>{tv(label)}</button>
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl bg-paper px-2 py-2.5"><strong className="tabular block text-sm font-medium">{value}</strong><span className="text-[11px] text-black/40">{tv(label)}</span></div>
}

function Timeline({ data, day, onAddMeal, onOpenWorkout, onCheckin }: { data: AppData; day: DayView; onAddMeal: (meal: string) => void; onOpenWorkout: () => void; onCheckin: () => void }) {
  const isToday = day.kind === 'today'
  const plan = day.plan
  const checkinDone = day.checkin ? day.checkin.sleepHours > 0 : false
  const rows: ReactNode[] = []

  if (day.kind === 'past' && !day.hasRecord) return <div className="mt-5 rounded-[22px] border border-dashed border-black/15 px-5 py-8 text-center text-sm text-black/40">{t('这天没有训练、饮食或状态记录')}</div>

  rows.push(<Row key="wake" time={data.profile.wakeTime || '起床'} sub="起床">
    <SlotCard icon={<Sun size={18} />} title={t('晨间自评')} subtitle={checkinDone && day.checkin ? t('睡眠 {s}h · 疲劳 {f}/5 · 压力 {p}/5', { s: day.checkin.sleepHours, f: day.checkin.fatigue, p: day.checkin.stress }) : day.kind === 'future' ? t('当天 6 点后打开 App 时填写') : t('记录睡眠、疲劳和可训练时间')}
      pill={checkinDone ? <StatusPill tone="done">{t('已完成')}</StatusPill> : day.kind === 'past' ? <StatusPill tone="rest">{t('未记录')}</StatusPill> : isToday ? <StatusPill tone="todo">{t('待完成')}</StatusPill> : <StatusPill tone="planned">{t('待记录')}</StatusPill>}
      onClick={isToday ? onCheckin : undefined} />
  </Row>)

  const mealRow = (meal: string) => {
    const foods = day.foods.filter(food => food.meal === meal)
    if (foods.length) {
      const kcal = foods.reduce((sum, food) => sum + food.calories, 0)
      const protein = foods.reduce((sum, food) => sum + food.protein, 0)
      return <Row key={meal} time={meal}><SlotCard icon={<Utensils size={17} />} title={foods.map(food => food.name).join(t('、'))} subtitle={t('{n} 项 · 蛋白质 {p}g', { n: foods.length, p: protein })} pill={<StatusPill tone="done">{kcal} kcal</StatusPill>} onClick={isToday ? () => onAddMeal(meal) : undefined} /></Row>
    }
    if (day.kind === 'future') return null
    if (isToday) return <Row key={meal} time={meal}><button onClick={() => onAddMeal(meal)} className="flex min-h-14 w-full items-center gap-3 rounded-[22px] border border-dashed border-black/25 px-4 text-left text-sm text-black/50"><Plus size={16} /> {t('记录{meal}', { meal: tv(meal) })}{t('，可拍照让 AI 识别')}</button></Row>
    return meal === '加餐' ? null : <Row key={meal} time={meal}><div className="flex min-h-12 items-center rounded-[22px] border border-dashed border-black/15 px-4 text-xs text-black/35">{t('未记录')}</div></Row>
  }

  rows.push(mealRow('早餐'), mealRow('午餐'))

  const trainingTitle = plan?.focus || day.schedule?.focus || '训练'
  const trainingMeta = plan ? t('{type} · {n} 分钟 · {e} 个动作', { type: plan.trainingType, n: plan.duration, e: plan.exercises.length }) : day.schedule ? t('{type} · {n} 分钟', { type: day.schedule.trainingType, n: day.schedule.duration }) : ''
  if (day.isRest) {
    rows.push(<Row key="train" time="训练"><SlotCard icon={<Moon size={17} />} title={t('休息日')} subtitle={trainingTitle !== '训练' ? tv(trainingTitle) : t('散步、拉伸，保证睡眠和蛋白质')} pill={<StatusPill tone="rest">{t('休息')}</StatusPill>} /></Row>)
  } else if (plan || day.schedule) {
    const done = plan ? day.completedExercises.length : 0
    const total = plan?.exercises.length ?? 0
    const pill = day.workoutFinished || (plan && total > 0 && done >= total) ? <StatusPill tone="done">{t('已完成')}</StatusPill>
      : day.kind === 'past' ? <StatusPill tone={done > 0 ? 'planned' : 'warn'}>{done > 0 ? t('完成 {d}/{t}', { d: done, t: total }) : t('未训练')}</StatusPill>
      : isToday && done > 0 ? <StatusPill tone="planned">{t('进行中')} {done}/{total}</StatusPill>
      : <StatusPill tone="planned">{t('已安排')}</StatusPill>
    const preview = day.kind === 'future' ? day.schedule?.exercises ?? [] : []
    rows.push(<Row key="train" time="训练">{day.kind === 'future'
      ? <FutureWorkout title={tv(trainingTitle)} subtitle={trainingMeta} exercises={preview} pill={pill} />
      : <SlotCard icon={<Dumbbell size={17} />} title={tv(trainingTitle)} subtitle={trainingMeta} pill={pill} onClick={isToday ? onOpenWorkout : undefined} />}</Row>)
  }

  const cardioMinutes = plan ? (plan.cardio.enabled ? plan.cardio.duration : 0) : day.schedule?.cardioMinutes || 0
  if (cardioMinutes > 0) rows.push(<Row key="cardio" time="有氧"><SlotCard icon={<Activity size={17} />} title={tv(plan?.cardio.type || '有氧')} subtitle={`${t('{n} 分钟', { n: cardioMinutes })}${plan?.cardio.intensity ? ` · ${tv(plan.cardio.intensity)}` : ''}`} pill={day.completedCardio ? <StatusPill tone="done">{t('已完成')}</StatusPill> : day.kind === 'past' ? <StatusPill tone="rest">{t('未完成')}</StatusPill> : <StatusPill tone="planned">{t('已安排')}</StatusPill>} onClick={isToday ? onOpenWorkout : undefined} /></Row>)

  rows.push(mealRow('晚餐'), mealRow('加餐'))

  if (day.kind === 'future') {
    const target = plan ?? data.plan
    rows.push(<Row key="diet" time="饮食"><SlotCard icon={<Utensils size={17} />} title={t('目标 {n} kcal', { n: target.calorieTarget })} subtitle={t('蛋白质 {p}g · 饮水 {w}ml', { p: target.proteinTarget, w: target.waterTarget })} pill={<StatusPill tone="planned">{t('参考')}</StatusPill>} /></Row>)
  }

  rows.push(<Row key="sleep" time={data.profile.sleepTime || '睡前'} sub="入睡"><div className="flex min-h-12 items-center gap-2 px-1 text-xs text-black/40"><Moon size={14} /> {t('目标入睡时间')}</div></Row>)

  return <div className="mt-5 space-y-3">{rows.filter(Boolean)}</div>
}

/** Upcoming training day: tap to see the planned exercises (fine-tuned on the day after its check-in). */
function FutureWorkout({ title, subtitle, exercises, pill }: { title: string; subtitle: string; exercises: { name: string; sets: number; reps: string }[]; pill: ReactNode }) {
  const [open, setOpen] = useState(true)
  return <div className="rounded-[22px] bg-white p-4 shadow-soft">
    <button onClick={() => setOpen(value => !value)} className="flex w-full items-start gap-3 text-left">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-paper"><Dumbbell size={17} /></span>
      <span className="min-w-0 flex-1"><strong className="block truncate font-medium">{title}</strong><small className="block truncate text-black/45">{subtitle}</small></span>
      <ChevronDown size={16} className={`mt-1 shrink-0 text-black/30 transition ${open ? 'rotate-180' : ''}`} />
    </button>
    {open && (exercises.length ? <ol className="mt-3 space-y-1.5 border-t border-black/[.05] pt-3">{exercises.map((exercise, index) => <li key={`${exercise.name}-${index}`} className="flex items-center gap-2 text-sm"><span className="tabular w-4 shrink-0 text-xs text-black/35">{index + 1}</span><span className="min-w-0 flex-1 truncate">{tv(exercise.name)}</span><span className="tabular shrink-0 text-xs text-black/45">{exercise.sets} × {exercise.reps}</span></li>)}</ol>
      : <p className="mt-3 border-t border-black/[.05] pt-3 text-xs text-black/40">{t('点右上角 ✦ 让 AI 安排未来 7 天的具体动作')}</p>)}
    <div className="mt-3 flex items-center justify-between gap-2">{pill}<small className="text-[11px] text-black/35">{t('当天会按状态微调')}</small></div>
  </div>
}

function Row({ time, sub, children }: { time: string; sub?: string; children: ReactNode }) {
  return <div className="grid grid-cols-[56px_1fr] gap-2">
    <div className="pt-3"><span className="tabular block text-[13px] leading-tight">{tv(time)}</span>{sub && <span className="text-[11px] text-black/40">{tv(sub)}</span>}</div>
    <div className="min-w-0">{children}</div>
  </div>
}

function SlotCard({ icon, title, subtitle, pill, onClick }: { icon: ReactNode; title: string; subtitle: string; pill: ReactNode; onClick?: () => void }) {
  const body = <>
    <div className="flex items-start gap-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-paper">{icon}</span>
      <span className="min-w-0 flex-1"><strong className="block truncate font-medium">{title}</strong><small className="block truncate text-black/45">{subtitle}</small></span>
    </div>
    <div className="mt-3 flex items-center justify-between gap-2">{pill}{onClick && <ChevronRight size={16} className="text-black/30" />}</div>
  </>
  return onClick
    ? <button onClick={onClick} className="block w-full rounded-[22px] bg-white p-4 text-left shadow-soft active:scale-[.99]">{body}</button>
    : <div className="rounded-[22px] bg-white p-4 shadow-soft">{body}</div>
}
