import { useState } from 'react'
import { ArrowRight, Bot, CalendarDays, Check, ChevronRight, CircleCheck, Droplets, Moon, Sparkles } from 'lucide-react'
import type { AppData, Tab } from '../types'
import { dailyScore } from '../services/ruleEngine'
import { formatLocalDate, greetingForHour, localDateString } from '../services/dateUtils'
import { dayView, weekDates } from '../services/schedule'
import { Card, Chip, ProgressBar, Ring } from '../components/ui'

const weekdayLetters = ['一', '二', '三', '四', '五', '六', '日']

export default function Home({ data, onTab, onCheckin, onSettings, onCalendar }: { data: AppData; onTab: (tab: Tab) => void; onCheckin: () => void; onSettings: () => void; onCalendar: (date?: string) => void }) {
  const [taskFilter, setTaskFilter] = useState<'all' | 'minimum' | 'full'>('all')
  const today = localDateString()
  const totals = data.foods.filter(food => (food.loggedDate || today) === today).reduce((a, f) => ({ calories: a.calories + f.calories, protein: a.protein + f.protein }), { calories: 0, protein: 0 })
  const score = dailyScore(totals.calories, totals.protein, data.checkin.waterMl, data.completedExercises.length, data.plan.exercises.length, data.checkin.sleepHours, { calories: data.plan.calorieTarget, protein: data.plan.proteinTarget, water: data.plan.waterTarget })
  const intensity = { low: '低强度', medium: '中等强度', high: '高强度' }[data.plan.intensity]
  const date = formatLocalDate(new Date(), { month: 'long', day: 'numeric', weekday: 'long' })
  const greeting = greetingForHour()
  const minimumTasks = [
    { label: `蛋白质至少 ${Math.max(100, data.plan.proteinTarget - 20)}g`, done: totals.protein >= Math.max(100, data.plan.proteinTarget - 20) },
    { label: `饮水至少 ${Math.min(2000, data.plan.waterTarget)}ml`, done: data.checkin.waterMl >= Math.min(2000, data.plan.waterTarget) },
    { label: data.plan.trainingType === 'Rest' ? '完成今日状态记录' : '至少完成 1 个训练动作', done: data.plan.trainingType === 'Rest' ? data.checkin.sleepHours > 0 : data.completedExercises.length > 0 }
  ]
  const regularTasks = [
    { label: `热量控制在 ${data.plan.calorieTarget} kcal 左右`, done: totals.calories > 0 && Math.abs(totals.calories - data.plan.calorieTarget) <= 150 },
    { label: `蛋白质达到 ${data.plan.proteinTarget}g`, done: totals.protein >= data.plan.proteinTarget },
    { label: `饮水达到 ${data.plan.waterTarget}ml`, done: data.checkin.waterMl >= data.plan.waterTarget },
    { label: '完成全部力量动作', done: data.plan.exercises.length > 0 && data.completedExercises.length >= data.plan.exercises.length },
    ...(data.plan.cardio.enabled ? [{ label: `完成 ${data.plan.cardio.duration} 分钟${data.plan.cardio.type}`, done: data.completedCardio }] : [])
  ]
  const minimumDone = minimumTasks.every(task => task.done)
  const allDone = minimumDone && regularTasks.every(task => task.done)
  const caloriePct = data.plan.calorieTarget ? Math.round(totals.calories / data.plan.calorieTarget * 100) : 0
  const week = weekDates(new Date()).map(day => dayView(data, day))
  const visibleTasks = [
    ...(taskFilter !== 'full' ? minimumTasks.map(task => ({ ...task, minimum: true })) : []),
    ...(taskFilter !== 'minimum' ? regularTasks.map(task => ({ ...task, minimum: false })) : [])
  ]

  return <div>
    <header className="mb-6 flex items-start justify-between gap-3 pt-2">
      <div className="min-w-0"><p className="text-sm text-black/45">{date}</p><h1 className="mt-1 text-[34px] font-normal leading-[1.1] tracking-tight">{greeting}，<br />{data.profile.name}</h1></div>
      <button onClick={onSettings} title="设置" aria-label="设置" className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white text-xl font-medium shadow-soft">{data.profile.name.slice(0, 1) || '我'}</button>
    </header>

    <section className="mb-4">
      <div className="mb-3 flex items-center justify-between"><span className="text-sm text-black/45">本周</span><button onClick={() => onCalendar()} title="打开日程" aria-label="打开日程" className="grid h-9 w-9 place-items-center rounded-full bg-white shadow-soft"><CalendarDays size={16} /></button></div>
      <div className="grid grid-cols-7 gap-1.5">
        {week.map((day, index) => {
          const style = day.kind === 'today' ? 'bg-ember text-white'
            : day.kind === 'past' ? (day.completed ? 'bg-ink text-white' : day.hasRecord ? 'bg-black/30 text-white' : 'bg-white/60 text-black/30')
            : day.isRest ? 'bg-transparent text-black/35 ring-1 ring-black/10' : 'bg-white text-ink'
          return <button key={day.date} onClick={() => onCalendar(day.date)} className="flex flex-col items-center gap-1.5">
            <span className={`text-[11px] ${day.kind === 'today' ? 'font-semibold text-ink' : 'text-black/40'}`}>{weekdayLetters[index]}</span>
            <span className={`tabular grid aspect-square w-full max-w-11 place-items-center rounded-full text-sm font-medium ${style}`}>{Number(day.date.slice(-2))}</span>
            <i className={`h-1 w-1 rounded-full ${day.kind !== 'past' && !day.isRest ? (day.kind === 'today' ? 'bg-ember' : 'bg-black/30') : 'bg-transparent'}`} />
          </button>
        })}
      </div>
    </section>

    <Card className="relative overflow-hidden !p-0">
      <div className="orb pointer-events-none absolute -right-20 -top-24 h-56 w-56 opacity-60" />
      <div className="relative p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0"><div className="flex items-center gap-1.5 text-xs text-black/50"><Sparkles size={13} /> 今日目标</div><h2 className="mt-2 text-[28px] font-normal leading-tight tracking-tight">{data.plan.focus}</h2><p className="mt-1 text-sm text-black/50">{data.plan.trainingType} · {intensity} · {data.plan.duration} 分钟</p></div>
          <div className="shrink-0 rounded-2xl bg-white/80 px-3 py-2 text-center backdrop-blur"><strong className="tabular block text-2xl font-normal">{score}</strong><span className="text-[10px] text-black/45">执行分数</span></div>
        </div>
        <p className="mt-4 text-sm leading-6 text-black/65">{data.plan.coachMessage}</p>
        <p className="mt-2 text-xs leading-5 text-black/40">调整依据：{data.plan.reason}</p>
        {data.plan.cardio.enabled && <p className="mt-2 text-xs font-medium text-ember">有氧：{data.plan.cardio.type} {data.plan.cardio.duration} 分钟</p>}
        <button onClick={() => onTab('workout')} className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-ink font-medium text-white active:scale-[.98]">开始训练 <ArrowRight size={17} /></button>
      </div>
    </Card>

    <div className="mt-3 grid grid-cols-2 gap-3">
      <Card onClick={() => onTab('nutrition')} className="flex flex-col items-center !px-3">
        <span className="self-start text-xs text-black/45">热量</span>
        <div className="mt-2"><Ring value={caloriePct} size={104}><strong className="tabular text-xl font-normal">{caloriePct}%</strong></Ring></div>
        <p className="tabular mt-3 text-center text-sm"><span className="text-ember">{totals.calories}</span> / {data.plan.calorieTarget}<span className="block text-xs text-black/40">kcal</span></p>
      </Card>
      <div className="grid gap-3">
        <Card onClick={() => onTab('nutrition')} className="!p-4">
          <span className="text-xs text-black/45">蛋白质</span>
          <p className="tabular mt-1 text-lg">{totals.protein}<span className="text-xs text-black/40"> / {data.plan.proteinTarget}g</span></p>
          <div className="mt-2"><ProgressBar value={data.plan.proteinTarget ? totals.protein / data.plan.proteinTarget * 100 : 0} /></div>
        </Card>
        <Card onClick={() => onTab('nutrition')} className="!p-4">
          <span className="flex items-center gap-1 text-xs text-black/45"><Droplets size={12} /> 饮水</span>
          <p className="tabular mt-1 text-lg">{data.checkin.waterMl}<span className="text-xs text-black/40"> / {data.plan.waterTarget}ml</span></p>
          <div className="mt-2"><ProgressBar value={data.plan.waterTarget ? data.checkin.waterMl / data.plan.waterTarget * 100 : 0} color="bg-[#5a8fd6]" /></div>
        </Card>
      </div>
    </div>

    <Card onClick={onCheckin} className="mt-3 flex items-center gap-4">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-paper"><Moon size={19} /></span>
      <span className="min-w-0 flex-1"><strong className="block font-medium">今日状态</strong><small className="text-black/45">疲劳 {data.checkin.fatigue}/5 · 睡眠 {data.checkin.sleepHours}h · 点击更新并重新生成计划</small></span>
      <ChevronRight size={18} className="shrink-0 text-black/30" />
    </Card>

    <Card className="mt-3 !bg-ember-soft !shadow-none">
      <div className="flex items-center gap-2 text-xs font-medium text-ember"><Bot size={15} /> 教练提醒</div>
      <p className="mt-2 text-sm leading-6 text-black/70">{totals.protein < data.plan.proteinTarget - 30 ? `目前还差 ${data.plan.proteinTarget - totals.protein}g 蛋白质，晚餐优先鱼、瘦肉或低脂奶。` : '蛋白质进度良好，保持总热量稳定。'}</p>
    </Card>

    <section className="mt-3 rounded-[30px] bg-mist p-5">
      <div className="flex items-center justify-between"><h3 className="text-lg font-medium">今日任务</h3><span className="tabular text-sm text-black/45">{[...minimumTasks, ...regularTasks].filter(task => task.done).length}/{minimumTasks.length + regularTasks.length}</span></div>
      {(allDone || minimumDone) && <div className="mt-3 flex items-center gap-3 rounded-2xl bg-white/70 p-3"><CircleCheck size={20} className="shrink-0 text-[#4d9a5a]" /><div><strong className="block text-sm font-medium">{allDone ? '恭喜你，今天的全部任务已完成' : '你已完成今日最低任务'}</strong><small className="text-black/50">{allDone ? '保持恢复，明天继续按计划推进。' : `还有 ${regularTasks.filter(task => !task.done).length} 项完整目标可以继续完成。`}</small></div></div>}
      <div className="scrollbar-none -mx-5 mt-4 flex gap-2 overflow-x-auto px-5"><Chip active={taskFilter === 'all'} onClick={() => setTaskFilter('all')}>全部</Chip><Chip active={taskFilter === 'minimum'} onClick={() => setTaskFilter('minimum')}>最低任务</Chip><Chip active={taskFilter === 'full'} onClick={() => setTaskFilter('full')}>完整目标</Chip></div>
      <div className="mt-3 divide-y divide-black/[.06]">{visibleTasks.map(task => <TaskRow key={task.label} {...task} />)}</div>
    </section>
  </div>
}

function TaskRow({ label, done, minimum }: { label: string; done: boolean; minimum: boolean }) {
  return <div className="flex min-h-12 items-center gap-3 text-sm">
    <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${done ? 'bg-ink text-white' : 'border border-black/20'}`}>{done && <Check size={14} />}</span>
    <span className={`flex-1 ${done ? 'text-black/40 line-through' : ''}`}>{label}</span>
    {minimum && <small className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-ember">最低</small>}
  </div>
}
