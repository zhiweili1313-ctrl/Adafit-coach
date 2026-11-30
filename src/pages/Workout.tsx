import { t, tv } from '../i18n'
import { Activity, ArrowUp, Bot, Check, ChevronDown, CircleAlert, Dumbbell, Info, RefreshCw, TrendingDown } from 'lucide-react'
import { useState } from 'react'
import type { AppData, Exercise, ExerciseLog } from '../types'
import { Card, PageHeader, primaryButton, secondaryButton } from '../components/ui'

const emptyLog: ExerciseLog = { weight: '', reps: '', rpe: '' }

export default function Workout({ data, onComplete, onCompleteCardio, onLowerWeight, onReplace, onDetail, onLiveFeedback, onFinish, onLogChange }: { data: AppData; onComplete: (id: string) => void; onCompleteCardio: () => void; onLowerWeight: (exercise: Exercise) => void; onReplace: (exercise: Exercise) => void; onDetail: (exercise: Exercise) => void; onLiveFeedback: (message: string) => Promise<string>; onFinish: () => void; onLogChange: (id: string, log: ExerciseLog) => void }) {
  const [open, setOpen] = useState<string | null>(data.plan.exercises[0]?.id ?? null)
  const [chatInput, setChatInput] = useState('')
  const [chat, setChat] = useState<{ role: 'user' | 'coach'; text: string }[]>([{ role: 'coach', text: t('训练中遇到重量、动作感觉或疼痛问题，直接告诉我。') }])
  const [chatLoading, setChatLoading] = useState(false)
  const done = data.completedExercises.length
  const total = data.plan.exercises.length
  const sendFeedback = async () => {
    const text = chatInput.trim()
    if (!text || chatLoading) return
    setChat(current => [...current, { role: 'user', text }])
    setChatInput(''); setChatLoading(true)
    try { const reply = await onLiveFeedback(text); setChat(current => [...current, { role: 'coach', text: reply }]) }
    catch { setChat(current => [...current, { role: 'coach', text: t('分析失败，请稍后再试。') }]) }
    finally { setChatLoading(false) }
  }
  return <div>
    <PageHeader title={t('今日训练')} subtitle={`${tv(data.plan.focus)} · ${t('{n} 分钟', { n: data.plan.duration })}`} />

    <Card className="relative overflow-hidden">
      <div className="orb pointer-events-none absolute -bottom-20 -right-12 h-48 w-48 opacity-70" />
      <div className="relative">
        <div className="flex items-start justify-between gap-3"><span className="text-xs text-black/45">{t('完成进度')}</span><span className="text-xs text-black/45">{data.plan.trainingType}</span></div>
        <p className="tabular mt-1 text-[44px] font-normal leading-none tracking-tight">{done}<span className="text-xl text-black/35"> / {total}</span></p>
        <div className="mt-4 flex gap-1.5">{data.plan.exercises.map(exercise => <i key={exercise.id} className={`h-1.5 flex-1 rounded-full ${data.completedExercises.includes(exercise.id) ? 'bg-ember' : 'bg-black/[.08]'}`} />)}</div>
        <p className="mt-4 max-w-[85%] text-sm leading-6 text-black/60">{tv(data.plan.coachMessage)}</p>
      </div>
    </Card>

    {data.plan.warnings.map(w => <div key={w} className="mt-3 flex gap-3 rounded-[22px] bg-ember-soft p-4 text-sm text-[#9a3412]"><CircleAlert size={20} className="shrink-0" />{tv(w)}</div>)}

    <section className="mt-3 rounded-[30px] bg-mist p-5">
      <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-full bg-ink text-white"><Bot size={18} /></span><div><strong className="block text-sm font-medium">{t('训练实时反馈')}</strong><small className="text-black/50">{t('边练边调整重量、次数和动作')}</small></div></div>
      <div className="mt-3 max-h-44 space-y-2 overflow-y-auto">{chat.map((item, index) => <div key={`${item.role}-${index}`} className={`w-fit max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-5 ${item.role === 'user' ? 'ml-auto bg-ink text-white' : 'bg-white text-black/70'}`}>{item.text}</div>)}</div>
      <div className="mt-3 flex items-center gap-2 rounded-full bg-white p-1 pl-4"><input value={chatInput} onChange={event => setChatInput(event.target.value)} onKeyDown={event => event.key === 'Enter' && sendFeedback()} className="min-h-10 min-w-0 flex-1 bg-transparent text-sm outline-none" placeholder={t('例如：高位下拉55kg只能做3次')} /><button disabled={!chatInput.trim() || chatLoading} onClick={sendFeedback} aria-label={t('发送')} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink text-white disabled:opacity-30">{chatLoading ? <RefreshCw size={16} className="animate-spin" /> : <ArrowUp size={17} />}</button></div>
    </section>

    {total === 0 ? <Card className="mt-3 py-10 text-center"><div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-paper"><Dumbbell /></div><h2 className="mt-4 text-lg font-medium">{t('今天安排恢复')}</h2><p className="mt-2 text-sm text-black/50">{t('散步 20 分钟，完成拉伸并保持蛋白质摄入。')}</p></Card> :
    <div className="mt-5"><h2 className="mb-3 text-lg font-medium">{t('动作清单')}</h2><div className="space-y-3">{data.plan.exercises.map((exercise, index) => {
      const completed = data.completedExercises.includes(exercise.id)
      const expanded = open === exercise.id
      const log = data.exerciseLogs?.[exercise.id] || emptyLog
      const setLog = (patch: Partial<ExerciseLog>) => onLogChange(exercise.id, { ...log, ...patch })
      return <Card key={exercise.id} className={`!p-4 ${completed ? '!bg-white/60' : ''}`}>
        <button onClick={() => setOpen(expanded ? null : exercise.id)} className="flex w-full items-center gap-3 text-left">
          <span className={`tabular grid h-11 w-11 shrink-0 place-items-center rounded-full text-sm font-medium ${completed ? 'bg-ink text-white' : 'bg-paper'}`}>{completed ? <Check size={18} /> : index + 1}</span>
          <span className="min-w-0 flex-1"><strong className={`block font-medium ${completed ? 'text-black/45' : ''}`}>{tv(exercise.name)}</strong><small className="text-black/45">{tv(exercise.muscle)} · {exercise.sets} {t('组 ×')} {exercise.reps} · {exercise.weight}</small></span>
          <ChevronDown size={19} className={`shrink-0 text-black/40 transition ${expanded ? 'rotate-180' : ''}`} />
        </button>
        {expanded && <div className="mt-4">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl bg-paper p-3"><small className="block text-black/40">{t('建议重量')}</small><strong className="mt-1 block text-sm font-medium">{exercise.weight}</strong></div>
            <div className="rounded-2xl bg-paper p-3"><small className="block text-black/40">{t('上次')}</small><strong className="mt-1 block text-sm font-medium">{exercise.lastWeight}</strong></div>
            <div className="rounded-2xl bg-paper p-3"><small className="block text-black/40">{t('目标 RPE')}</small><strong className="mt-1 block text-sm font-medium">7-8</strong></div>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <input aria-label={t('本次重量')} inputMode="decimal" value={log.weight} onChange={e => setLog({ weight: e.target.value })} placeholder={t('实际重量')} className="min-h-11 min-w-0 rounded-2xl border border-black/[.08] px-3 text-xs outline-none focus:border-ink" />
            <input aria-label={t('实际次数')} inputMode="numeric" value={log.reps} onChange={e => setLog({ reps: e.target.value.replace(/[^0-9/×x ]/g, '') })} placeholder={t('实际次数')} className="min-h-11 min-w-0 rounded-2xl border border-black/[.08] px-3 text-xs outline-none focus:border-ink" />
            <input aria-label="RPE" inputMode="numeric" value={log.rpe} onChange={e => setLog({ rpe: e.target.value.replace(/[^0-9.]/g, '').slice(0, 4) })} placeholder="RPE 1-10" className="min-h-11 min-w-0 rounded-2xl border border-black/[.08] px-3 text-xs outline-none focus:border-ink" />
          </div>
          <button onClick={() => onLowerWeight(exercise)} className="mt-2 flex min-h-10 w-full items-center justify-center gap-2 rounded-full bg-ember-soft text-xs font-medium text-ember"><TrendingDown size={15} /> {t('当前建议重量拉不动，帮我降重')}</button>
          <p className="mt-3 rounded-2xl bg-mist p-3 text-xs leading-5 text-mist-ink">{tv(exercise.cues)}</p>
          <div className="mt-3 flex gap-2"><button onClick={() => onReplace(exercise)} className={`${secondaryButton} flex flex-1 items-center justify-center gap-2`}><RefreshCw size={15} /> {t('替换')}</button><button onClick={() => onDetail(exercise)} className={`${secondaryButton} flex flex-1 items-center justify-center gap-2`}><Info size={15} /> {t('要领')}</button></div>
          <button onClick={() => onComplete(exercise.id)} className={`${primaryButton} mt-2 flex w-full items-center justify-center gap-2 ${completed ? '!bg-black/[.06] !text-ink' : ''}`}><Check size={17} /> {completed ? t('已完成（点击撤销）') : t('完成动作')}</button>
        </div>}
      </Card>
    })}</div></div>}

    {data.plan.cardio.enabled && <section className={`mt-3 rounded-[26px] p-5 ${data.completedCardio ? 'bg-white text-ink shadow-soft' : 'bg-ember text-white'}`}>
      <div className="flex items-start gap-3"><span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${data.completedCardio ? 'bg-paper' : 'bg-white/20'}`}><Activity size={20} /></span><span className="flex-1"><small className="opacity-70">{t('训练后有氧')}</small><h3 className="mt-0.5 text-lg font-medium">{tv(data.plan.cardio.type)} · {data.plan.cardio.duration} {t('分钟')}</h3><p className="mt-1 text-xs leading-5 opacity-70">{tv(data.plan.cardio.intensity)} · {tv(data.plan.cardio.target)}</p></span></div>
      <button onClick={onCompleteCardio} className={`mt-4 min-h-11 w-full rounded-full text-sm font-medium ${data.completedCardio ? 'bg-black/[.06]' : 'bg-white text-ember'}`}>{data.completedCardio ? t('有氧已完成（点击撤销）') : t('完成有氧')}</button>
    </section>}
    <button onClick={onFinish} className={`${primaryButton} mt-5 w-full`}>{t('结束并保存训练')}</button>
  </div>
}
