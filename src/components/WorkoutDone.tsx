import { t, tv } from '../i18n'
import { CalendarDays, Check, Circle, Flame, House, RefreshCw, RotateCcw, Sparkles, Timer } from 'lucide-react'
import type { AppData } from '../types'
import { localDateString, parseLocalDate } from '../services/dateUtils'
import { scheduleForDate } from '../services/schedule'
import { weightUnitOf } from '../services/units'
import { nextLoad } from '../services/progression'
import { effortLabel, exerciseMs, fmtClock, workoutMs } from '../services/timer'

/**
 * Full-screen summary shown after "结束并保存": what was done today, what is left of today's plan,
 * the coach's note on the session, and a peek at tomorrow.
 */
export default function WorkoutDone({ data, coachNote, loading, onClose, onCalendar, onHome, onReopen }: { data: AppData; coachNote: string; loading: boolean; onClose: () => void; onCalendar: () => void; onHome: () => void; onReopen: () => void }) {
  const today = localDateString()
  const plan = data.plan
  const logs = data.exerciseLogs || {}
  const unit = weightUnitOf(data.profile)
  const rows = plan.exercises.map(exercise => {
    const sets = (logs[exercise.id]?.sets || []).filter(set => set.reps || set.weight)
    const volume = sets.reduce((sum, set) => sum + (Number.parseFloat(set.reps) || 0) * (Number.parseFloat(set.weight) || 0), 0)
    const top = Math.max(0, ...sets.map(set => Number.parseFloat(set.weight) || 0))
    return { exercise, sets: sets.length, volume, top, ms: exerciseMs(logs[exercise.id]), done: data.completedExercises.includes(exercise.id) }
  })
  const changes = plan.exercises.map(exercise => ({ exercise, record: nextLoad(exercise, logs[exercise.id], unit, today) })).filter(item => item.record)
  const duration = workoutMs(data)
  const status = data.workoutStatus
  const setsLogged = rows.reduce((sum, row) => sum + row.sets, 0)
  const volume = Math.round(rows.reduce((sum, row) => sum + row.volume, 0))
  const foods = data.foods.filter(food => (food.loggedDate || today) === today)
  const protein = foods.reduce((sum, food) => sum + food.protein, 0)
  const calories = foods.reduce((sum, food) => sum + food.calories, 0)
  const remaining = [
    { label: t('力量训练'), done: true },
    ...(plan.cardio.enabled ? [{ label: `${tv(plan.cardio.type)} · ${t('{n} 分钟', { n: plan.cardio.duration })}`, done: data.completedCardio }] : []),
    { label: t('蛋白质 {a}/{b}g', { a: protein, b: plan.proteinTarget }), done: protein >= plan.proteinTarget },
    { label: t('饮水 {a}/{b}ml', { a: data.checkin.waterMl, b: plan.waterTarget }), done: data.checkin.waterMl >= plan.waterTarget },
    { label: t('热量 {a}/{b} kcal', { a: calories, b: plan.calorieTarget }), done: calories > 0 && Math.abs(calories - plan.calorieTarget) <= plan.calorieTarget * 0.1 }
  ]
  const allDone = remaining.every(item => item.done)
  const tomorrow = new Date(parseLocalDate(today)); tomorrow.setDate(tomorrow.getDate() + 1)
  const next = scheduleForDate(data, tomorrow)

  return <div className="fixed inset-0 z-50 flex justify-center bg-black/35" onMouseDown={onClose}>
    <div className="flex h-dvh w-full max-w-[min(430px,100dvw)] flex-col overflow-y-auto bg-paper px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(2rem,env(safe-area-inset-top))]" onMouseDown={event => event.stopPropagation()}>
      <div className="text-center">
        <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-ember text-white shadow-[0_12px_30px_rgba(241,90,34,.35)]"><Check size={40} strokeWidth={2.6} /></div>
        <h1 className="mt-4 text-[28px] font-normal tracking-tight">{allDone ? t('今日计划全部完成') : t('今日训练完成')}</h1>
        <p className="mt-1 text-sm text-black/50">{tv(plan.focus)} · {t('已保存到日程')}</p>
        {(duration > 0 || status) && <div className="mt-3 flex justify-center gap-2 text-sm">
          {duration > 0 && <span className="tabular flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 shadow-soft"><Timer size={14} className="text-black/40" />{fmtClock(duration)}</span>}
          {status && <span className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 shadow-soft"><Flame size={14} className="text-ember" />{t('努力程度')} <b className="tabular font-medium">{status.effort}/10</b> <span className="text-black/45">{t(effortLabel(status.effort))}</span></span>}
        </div>}
      </div>

      <div className="mt-6 grid grid-cols-3 gap-2 text-center">
        <Stat value={`${data.completedExercises.length}/${plan.exercises.length}`} label={t('动作')} />
        <Stat value={String(setsLogged)} label={t('记录组数')} />
        <Stat value={volume ? `${volume.toLocaleString()}` : '—'} label={t('总容量 ({u})', { u: unit })} />
      </div>

      {rows.length > 0 && <section className="mt-3 rounded-[22px] bg-white p-4 shadow-soft">
        {rows.map(row => <div key={row.exercise.id} className="flex items-center gap-3 border-b border-black/[.05] py-2 text-sm last:border-0">
          {row.done ? <Check size={16} className="shrink-0 text-ember" /> : <Circle size={16} className="shrink-0 text-black/20" />}
          <span className={`min-w-0 flex-1 truncate ${row.done ? '' : 'text-black/40'}`}>{tv(row.exercise.name)}</span>
          <span className="tabular shrink-0 text-xs text-black/45">{row.sets ? t('{n} 组', { n: row.sets }) : t('未记录')}{row.top ? ` · ${row.top} ${unit}` : ''}{row.ms ? ` · ${fmtClock(row.ms)}` : ''}</span>
        </div>)}
      </section>}

      {changes.length > 0 && <section className="mt-3 rounded-[22px] bg-white p-4 shadow-soft">
        <strong className="text-sm">{t('下次建议重量')}</strong>
        <div className="mt-2 space-y-1.5">{changes.map(({ exercise, record }) => <p key={exercise.id} className="flex items-center justify-between gap-2 text-sm"><span className="min-w-0 truncate">{tv(exercise.name)}</span><span className="tabular shrink-0 text-xs"><span className="text-black/40">{record!.top} → </span><b className={`font-medium ${record!.next > record!.top ? 'text-ember' : ''}`}>{record!.next} {unit}</b> <span className="text-black/40">{record!.next > record!.top ? t('加重') : record!.next < record!.top ? t('减轻') : t('保持')}</span></span></p>)}</div>
        <p className="mt-2 text-[11px] leading-4 text-black/40">{t('按你今天每组完成的次数和 RPE 自动调整')}</p>
      </section>}

      <section className="mt-3 rounded-[22px] bg-mist p-4">
        <strong className="flex items-center gap-1.5 text-sm text-mist-ink"><Sparkles size={15} />{t('教练点评')}</strong>
        <p className="mt-1.5 text-sm leading-6 text-black/65">{loading ? <span className="flex items-center gap-2 text-black/45"><RefreshCw size={14} className="animate-spin" />{t('AI 正在根据你的记录调整下一次训练…')}</span> : coachNote || t('训练已保存。下次训练会参考今天记录的重量和次数。')}</p>
      </section>

      <section className="mt-3 rounded-[22px] bg-white p-4 shadow-soft">
        <strong className="text-sm">{allDone ? t('今天的目标都达成了') : t('今天还剩')}</strong>
        <div className="mt-2 space-y-1.5">{remaining.map(item => <p key={item.label} className={`flex items-center gap-2 text-sm ${item.done ? 'text-black/40' : ''}`}>{item.done ? <Check size={15} className="text-ember" /> : <Circle size={15} className="text-black/25" />}{item.label}</p>)}</div>
      </section>

      {next && <p className="mt-3 px-1 text-xs text-black/45">{t('明天')}{t('：')}{next.trainingType === 'Rest' ? t('休息日') : `${next.trainingType} · ${tv(next.focus)}`}</p>}

      <div className="mt-auto grid grid-cols-2 gap-2 pt-6">
        <button onClick={onCalendar} className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-white text-sm font-medium shadow-soft"><CalendarDays size={17} />{t('查看日程')}</button>
        <button onClick={onHome} className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-ink text-sm font-medium text-white"><House size={17} />{t('回到首页')}</button>
      </div>
      <button onClick={onReopen} className="mx-auto mt-3 flex items-center gap-1 text-xs text-black/40"><RotateCcw size={12} />{t('还要继续练？重新打开今天的训练')}</button>
    </div>
  </div>
}

function Stat({ value, label }: { value: string; label: string }) {
  return <div className="rounded-2xl bg-white px-2 py-3 shadow-soft"><strong className="tabular block text-lg font-normal">{value}</strong><span className="text-[11px] text-black/45">{label}</span></div>
}
