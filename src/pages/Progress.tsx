import { t } from '../i18n'
import { lengthUnitOf, showLength, showWeight, weightUnitOf } from '../services/units'
import { useState } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowDown, ArrowUp, CalendarDays, ChevronRight, FileText, Plus } from 'lucide-react'
import type { AppData } from '../types'
import { Card, IconButton, MiniBars, PageHeader, ProgressBar, primaryButton } from '../components/ui'
import { localDateString } from '../services/dateUtils'
import { dailyScore } from '../services/ruleEngine'
import { dayView, weekDates } from '../services/schedule'

const weekdayLetters = () => ['一', '二', '三', '四', '五', '六', '日'].map(day => t(day))

export default function Progress({ data, onReport, onCalendar, onBodyMetrics }: { data: AppData; onReport: () => void; onCalendar: () => void; onBodyMetrics: () => void }) {
  const [metric, setMetric] = useState<'weight' | 'waist'>('weight')
  const today = localDateString()
  const todayFoods = data.foods.filter(food => (food.loggedDate || today) === today)
  const calories = todayFoods.reduce((sum, food) => sum + food.calories, 0)
  const protein = todayFoods.reduce((sum, food) => sum + food.protein, 0)
  const workoutRate = data.plan.exercises.length ? Math.round(data.completedExercises.length / data.plan.exercises.length * 100) : 0
  const proteinRate = data.plan.proteinTarget && protein ? Math.min(100, Math.round(protein / data.plan.proteinTarget * 100)) : 0
  const calorieRate = data.plan.calorieTarget && calories ? Math.max(0, Math.round((1 - Math.abs(calories - data.plan.calorieTarget) / data.plan.calorieTarget) * 100)) : 0
  const sleepRate = data.checkin.sleepHours ? Math.min(100, Math.round(data.checkin.sleepHours / 8 * 100)) : 0
  const first = data.weightHistory[0]
  const last = data.weightHistory[data.weightHistory.length - 1]
  const weightChange = first && last ? last.weight - first.weight : 0
  const waistEntries = data.weightHistory.filter(entry => entry.waist > 0)
  const lastWaist = waistEntries[waistEntries.length - 1]
  const waistChange = waistEntries.length > 1 ? lastWaist.waist - waistEntries[0].waist : 0
  const recentWeights = data.weightHistory.slice(-7).map(entry => entry.weight).filter(value => value > 0)
  const minW = Math.min(...recentWeights), maxW = Math.max(...recentWeights)
  const weightBars = Array.from({ length: 7 }, (_, index) => {
    const value = recentWeights[recentWeights.length - 7 + index]
    if (value === undefined) return null
    return maxW === minW ? .6 : .25 + (value - minW) / (maxW - minW) * .75
  })
  const todayScore = dailyScore(calories, protein, data.checkin.waterMl, data.completedExercises.length, data.plan.exercises.length, data.checkin.sleepHours, { calories: data.plan.calorieTarget, protein: data.plan.proteinTarget, water: data.plan.waterTarget })
  const week = weekDates(new Date()).map(day => dayView(data, day))
  const weekScores = week.map(day => day.kind === 'today' ? todayScore : day.score)
  const recordedScores = weekScores.filter((value): value is number => value !== null)
  const weekAverage = recordedScores.length ? Math.round(recordedScores.reduce((a, b) => a + b, 0) / recordedScores.length) : 0
  const wUnit = weightUnitOf(data.profile)
  const lUnit = lengthUnitOf(data.profile)
  const chartData = (metric === 'waist' ? waistEntries : data.weightHistory).map(entry => ({ ...entry, weight: showWeight(entry.weight, wUnit), waist: showLength(entry.waist, lUnit) }))

  return <div>
    <PageHeader title={t('进度')} subtitle={t('仅显示已记录数据')} action={<IconButton title={t('查看日程')} onClick={onCalendar}><CalendarDays size={20} /></IconButton>} />

    <Card>
      <div className="flex items-start justify-between gap-3">
        <div><span className="text-xs uppercase tracking-wide text-black/45">{t('体重')}</span><p className="tabular mt-1 text-[44px] font-normal leading-none tracking-tight">{showWeight(last?.weight ?? data.profile.weightKg, wUnit)}<span className="ml-1 text-lg text-black/40">{wUnit}</span></p></div>
        <button onClick={onBodyMetrics} className="flex min-h-9 items-center gap-1 rounded-full bg-ink px-3 text-xs font-medium text-white"><Plus size={14} /> {t('记录')}</button>
      </div>
      <div className="mt-4 grid grid-cols-[1fr_auto] items-end gap-5">
        <div className="space-y-1 text-sm">
          <p className="flex items-center gap-1">{t('较首次')} {first && last && data.weightHistory.length > 1 ? <span className={`flex items-center gap-0.5 ${weightChange > 0 ? 'text-ember' : 'text-[#4d9a5a]'}`}>{weightChange > 0 ? '+' : ''}{(wUnit === 'lb' ? weightChange * 2.20462 : weightChange).toFixed(1)} {wUnit} {weightChange > 0 ? <ArrowUp size={13} /> : <ArrowDown size={13} />}</span> : <span className="text-black/40">{t('暂无趋势')}</span>}</p>
          <p className="text-xs text-black/45">{t('目标')} {showWeight(data.profile.targetWeightKg, wUnit)} {wUnit}</p>
        </div>
        <div className="w-32"><MiniBars values={weightBars} highlight={weightBars.length - 1} height={52} /></div>
      </div>
    </Card>

    <div className="mt-3 grid grid-cols-2 gap-3">
      <Card className="!p-4"><span className="text-xs text-black/45">{t('腰围')}</span><p className="tabular mt-1 text-2xl">{lastWaist ? showLength(lastWaist.waist, lUnit) : '—'}<span className="ml-1 text-sm text-black/40">{lUnit}</span></p><p className="mt-1 text-xs text-black/45">{waistEntries.length > 1 ? t('较首次 {n} {u}', { n: `${waistChange > 0 ? '+' : ''}${showLength(waistChange, lUnit).toFixed(1)}`, u: lUnit }) : t('点“记录”添加腰围')}</p></Card>
      <Card onClick={onCalendar} className="!p-4"><span className="flex items-center justify-between text-xs text-black/45">{t('本周均分')} <ChevronRight size={14} /></span><p className="tabular mt-1 text-2xl">{weekAverage}<span className="ml-1 text-sm text-black/40">{t('分')}</span></p><p className="mt-1 text-xs text-black/45">{t('已记录 {n} 天', { n: recordedScores.length })}</p></Card>
    </div>

    <Card className="mt-3">
      <div className="flex items-center justify-between"><h2 className="text-lg font-medium">{t('本周执行')}</h2><span className="text-xs text-black/45">{t('每日执行分数')}</span></div>
      <div className="mt-2 flex justify-between gap-1.5">{weekScores.map((value, index) => <span key={index} className="tabular flex-1 text-center text-[10px] text-black/40">{value ?? ''}</span>)}</div>
      <div className="mt-1"><MiniBars values={weekScores.map(value => value === null ? null : value / 100)} labels={weekdayLetters()} highlight={week.findIndex(day => day.kind === 'today')} height={120} /></div>
    </Card>

    <Card className="mt-3">
      <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-medium">{t('身体趋势')}</h2><div className="flex rounded-full bg-black/[.05] p-1 text-xs"><button onClick={() => setMetric('weight')} className={`rounded-full px-3 py-1.5 ${metric === 'weight' ? 'bg-white shadow-sm' : 'text-black/45'}`}>{t('体重')}</button><button onClick={() => setMetric('waist')} className={`rounded-full px-3 py-1.5 ${metric === 'waist' ? 'bg-white shadow-sm' : 'text-black/45'}`}>{t('腰围')}</button></div></div>
      {chartData.length ? <div className="h-52 w-full"><ResponsiveContainer><AreaChart data={chartData} margin={{ left: -20, right: 4 }}><defs><linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f15a22" stopOpacity={.28}/><stop offset="1" stopColor="#f15a22" stopOpacity={0}/></linearGradient></defs><CartesianGrid vertical={false} stroke="#eceef0" /><XAxis dataKey="date" tickLine={false} axisLine={false} fontSize={10} /><YAxis domain={['dataMin - 0.5', 'dataMax + 0.5']} tickLine={false} axisLine={false} fontSize={10} /><Tooltip contentStyle={{ borderRadius: 14, border: 'none', boxShadow: '0 8px 24px rgba(0,0,0,.08)' }} /><Area type="monotone" dataKey={metric} stroke="#f15a22" strokeWidth={2.5} fill="url(#chartFill)" /></AreaChart></ResponsiveContainer></div> : <div className="grid h-52 place-items-center rounded-2xl bg-paper text-center"><div><strong className="text-sm font-medium">{metric === 'waist' ? t('暂无腰围数据') : t('暂无身体数据')}</strong><p className="mt-1 text-xs text-black/40">{t('点上方“记录”添加体重和腰围')}</p></div></div>}
    </Card>

    <Card className="mt-3"><h2 className="text-lg font-medium">{t('今日执行')}</h2><div className="mt-4 space-y-4">{[[t('训练完成率'), workoutRate, 'bg-ink'], [t('蛋白质达标率'), proteinRate, 'bg-ink'], [t('热量控制进度'), calorieRate, 'bg-ember'], [t('睡眠完成率'), sleepRate, 'bg-[#5a8fd6]']].map(([name, value, color]) => <div key={String(name)}><div className="mb-2 flex justify-between text-sm"><span className="text-black/65">{name}</span><span className="tabular">{value}%</span></div><ProgressBar value={Number(value)} color={String(color)} /></div>)}</div></Card>

    <section className="mt-3 rounded-[30px] bg-mist p-5"><div className="flex items-center gap-2"><FileText size={18} /><h2 className="text-lg font-medium">{t('周报')}</h2></div><p className="mt-2 text-sm leading-6 text-black/60">{data.weightHistory.length || todayFoods.length || data.completedExercises.length ? t('根据已有记录生成周报；缺失项目会按暂无数据处理。') : t('当前没有足够记录。完成饮食、训练或身体数据记录后再生成周报。')}</p><button disabled={!data.weightHistory.length && !todayFoods.length && !data.completedExercises.length} onClick={onReport} className={`${primaryButton} mt-4 w-full`}>{t('生成完整周报')}</button></section>
  </div>
}
