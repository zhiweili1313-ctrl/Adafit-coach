import { useMemo, useState } from 'react'
import { ArrowRight, Bot, CalendarDays, Check, CircleCheck, Moon, Sparkles } from 'lucide-react'
import type { AppData, Tab } from '../types'
import { dailyScore } from '../services/ruleEngine'
import { formatLocalDate, greetingForHour, localDateString } from '../services/dateUtils'
import { dayView, weekDates, weekIndexOf, weekStarts } from '../services/schedule'
import WeekPager from '../components/WeekPager'
import TapButton from '../components/TapButton'
import { Avatar, Card, Chip, ProgressBar, Ring } from '../components/ui'
import { DayCircle, DayDot } from '../components/DayCircle'

const weekdayLetters = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']

export default function Home({ data, onTab, onCheckin, onSettings, onCalendar }: { data: AppData; onTab: (tab: Tab) => void; onCheckin: () => void; onSettings: () => void; onCalendar: (date?: string) => void }) {
  const [taskFilter, setTaskFilter] = useState<'all' | 'minimum' | 'full'>('all')
  const [showReason, setShowReason] = useState(false)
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
  const checkedIn = data.checkin.sleepHours > 0
  const caloriePct = data.plan.calorieTarget ? Math.round(totals.calories / data.plan.calorieTarget * 100) : 0
  const homeWeeks = useMemo(() => weekStarts(8, 4), [])
  const thisWeekPage = weekIndexOf(homeWeeks, today)
  const [weekPage, setWeekPage] = useState(thisWeekPage)
  const visibleDays = weekDates(homeWeeks[weekPage] ?? new Date())
  const weekLabel = `${formatLocalDate(visibleDays[0], { month: 'numeric', day: 'numeric' })} – ${formatLocalDate(visibleDays[6], { month: 'numeric', day: 'numeric' })}`
  const visibleTasks = [
    ...(taskFilter !== 'full' ? minimumTasks.map(task => ({ ...task, minimum: true })) : []),
    ...(taskFilter !== 'minimum' ? regularTasks.map(task => ({ ...task, minimum: false })) : [])
  ]

  return <div>
    <header className="mb-3 flex items-center justify-between gap-3 pt-1">
      <div className="min-w-0"><p className="text-xs text-black/45">{date}</p><h1 className="mt-0.5 truncate text-[26px] font-normal leading-tight tracking-tight">{greeting}，{data.profile.name}</h1></div>
      <div className="flex shrink-0 items-center gap-2">
        <button onClick={() => onCalendar()} title="打开日程" aria-label="打开日程" className="grid h-11 w-11 place-items-center rounded-full bg-white shadow-soft active:scale-95"><CalendarDays size={18} /></button>
        <button onClick={onSettings} title="设置与头像" aria-label="设置与头像" className="rounded-full shadow-soft active:scale-95"><Avatar name={data.profile.name} src={data.profile.avatar} size={44} /></button>
      </div>
    </header>

    <section className="mb-3 rounded-[26px] bg-white px-2 pb-2 pt-3 shadow-soft">
      <div className="mb-1 flex h-6 items-center justify-between px-2 text-xs">
        <span className="tabular text-black/45">{weekPage === thisWeekPage ? '本周' : weekLabel}</span>
        {weekPage !== thisWeekPage ? <button onClick={() => setWeekPage(thisWeekPage)} className="rounded-full bg-paper px-2.5 py-0.5 text-[11px]">回到本周</button> : <span className="text-[11px] text-black/30">左右滑动 · 点日期看日程</span>}
      </div>
      <WeekPager pages={homeWeeks} page={weekPage} onPageChange={setWeekPage} getKey={monday => localDateString(monday)} renderPage={monday => <div className="grid grid-cols-7 py-1">
        {weekDates(monday).map(date => dayView(data, date)).map((day, index) => <TapButton key={day.date} onTap={() => onCalendar(day.date)} aria-label={`查看 ${day.date} 的日程`} className="flex flex-col items-center gap-1 rounded-2xl py-1 active:bg-paper">
          <span className={`text-[11px] ${day.kind === 'today' ? 'font-medium text-ember' : 'text-black/40'}`}>{weekdayLetters[index]}</span>
          <DayCircle day={day} size={40} />
          <DayDot day={day} />
        </TapButton>)}
      </div>} />
    </section>

    <Card className="relative overflow-hidden !p-0">
      <div className="orb pointer-events-none absolute -right-20 -top-24 h-52 w-52 opacity-55" />
      <div className="relative p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0"><div className="flex items-center gap-1.5 text-xs text-black/50"><Sparkles size={13} /> 今日目标</div><h2 className="mt-1.5 text-2xl font-normal leading-tight tracking-tight">{data.plan.focus}</h2><p className="mt-1 text-xs text-black/50">{data.plan.trainingType} · {intensity} · {data.plan.duration} 分钟{data.plan.cardio.enabled ? ` · 有氧 ${data.plan.cardio.duration} 分钟` : ''}</p></div>
          <div className="shrink-0 rounded-2xl bg-white/85 px-3 py-1.5 text-center backdrop-blur"><strong className="tabular block text-2xl font-normal">{score}</strong><span className="text-[10px] text-black/45">执行分数</span></div>
        </div>
        <button onClick={() => setShowReason(value => !value)} className="mt-3 block w-full text-left"><p className={`text-sm leading-6 text-black/65 ${showReason ? '' : 'line-clamp-2'}`}>{data.plan.coachMessage}</p>{showReason ? <p className="mt-1.5 text-xs leading-5 text-black/40">调整依据：{data.plan.reason}</p> : <span className="text-xs text-black/35">展开调整依据</span>}</button>
        <div className="mt-4 flex gap-2">
          <button onClick={() => onTab('workout')} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-ink font-medium text-white active:scale-[.98]">开始训练 <ArrowRight size={17} /></button>
          <button onClick={onCheckin} className="flex min-h-12 items-center gap-1.5 rounded-full bg-white px-4 text-sm shadow-soft active:scale-[.98]"><Moon size={15} /> {checkedIn ? '状态' : '自评'}</button>
        </div>
      </div>
    </Card>

    <Card onClick={() => onTab('nutrition')} className="mt-3 flex items-center gap-4 !py-4">
      <Ring value={caloriePct} size={92} stroke={9}><div><strong className="tabular block text-lg font-normal leading-none">{caloriePct}%</strong><span className="text-[10px] text-black/40">热量</span></div></Ring>
      <div className="min-w-0 flex-1 space-y-3">
        <p className="tabular text-sm"><span className="text-xl text-ember">{totals.calories}</span><span className="text-black/40"> / {data.plan.calorieTarget} kcal</span></p>
        <MiniMetric label="蛋白质" value={totals.protein} target={data.plan.proteinTarget} unit="g" />
        <MiniMetric label="饮水" value={data.checkin.waterMl} target={data.plan.waterTarget} unit="ml" color="bg-[#5a8fd6]" />
      </div>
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

function MiniMetric({ label, value, target, unit, color = 'bg-ink' }: { label: string; value: number; target: number; unit: string; color?: string }) {
  return <div>
    <div className="mb-1 flex items-baseline justify-between gap-2 text-xs"><span className="text-black/45">{label}</span><span className="tabular">{value}<span className="text-black/35"> / {target}{unit}</span></span></div>
    <ProgressBar value={target ? value / target * 100 : 0} color={color} />
  </div>
}
