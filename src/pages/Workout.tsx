import { t, tv } from '../i18n'
import { Activity, ArrowUp, Bot, Check, ChevronDown, CircleAlert, Dumbbell, Info, RefreshCw, Repeat2, TrendingDown } from 'lucide-react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import type { AppData, Exercise, ExerciseLog } from '../types'
import { Modal, primaryButton } from '../components/ui'

const emptyLog: ExerciseLog = { weight: '', reps: '', rpe: '' }

/**
 * Workout page, kept short on purpose: a one-line progress header, then the exercise
 * checklist. Tap the circle to finish an exercise (the next one opens), tap the row to
 * log weight/reps/RPE. Live coaching lives in a sheet behind the "问教练" button.
 */
export default function Workout({ data, onComplete, onCompleteCardio, onLowerWeight, onReplace, onDetail, onLiveFeedback, onFinish, onLogChange }: { data: AppData; onComplete: (id: string) => void; onCompleteCardio: () => void; onLowerWeight: (exercise: Exercise) => void; onReplace: (exercise: Exercise) => void; onDetail: (exercise: Exercise) => void; onLiveFeedback: (message: string) => Promise<string>; onFinish: () => void; onLogChange: (id: string, log: ExerciseLog) => void }) {
  const exercises = data.plan.exercises
  const firstOpen = exercises.find(exercise => !data.completedExercises.includes(exercise.id))?.id ?? null
  const [open, setOpen] = useState<string | null>(firstOpen)
  const [coachOpen, setCoachOpen] = useState(false)
  const [chatInput, setChatInput] = useState('')
  const [chat, setChat] = useState<{ role: 'user' | 'coach'; text: string }[]>([{ role: 'coach', text: t('训练中遇到重量、动作感觉或疼痛问题，直接告诉我。') }])
  const [chatLoading, setChatLoading] = useState(false)
  const done = data.completedExercises.length
  const total = exercises.length
  const cardio = data.plan.cardio

  const sendFeedback = async () => {
    const text = chatInput.trim()
    if (!text || chatLoading) return
    setChat(current => [...current, { role: 'user', text }])
    setChatInput(''); setChatLoading(true)
    try { const reply = await onLiveFeedback(text); setChat(current => [...current, { role: 'coach', text: reply }]) }
    catch { setChat(current => [...current, { role: 'coach', text: t('分析失败，请稍后再试。') }]) }
    finally { setChatLoading(false) }
  }

  const toggleDone = (exercise: Exercise) => {
    const finishing = !data.completedExercises.includes(exercise.id)
    onComplete(exercise.id)
    if (finishing) {
      // jump to the next unfinished exercise
      const next = exercises.find(item => item.id !== exercise.id && !data.completedExercises.includes(item.id))
      setOpen(next?.id ?? null)
    }
  }

  return <div>
    <header className="mb-3 flex items-start justify-between gap-3 pt-1">
      <div className="min-w-0">
        <h1 className="text-[26px] font-normal leading-tight tracking-tight">{t('今日训练')}</h1>
        <p className="mt-0.5 truncate text-sm text-black/45">{tv(data.plan.focus)} · {t('{n} 分钟', { n: data.plan.duration })}{cardio.enabled ? t(' · 有氧 {n} 分钟', { n: cardio.duration }) : ''}</p>
      </div>
      <button onClick={() => setCoachOpen(true)} className="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-ink px-4 text-sm text-white active:scale-95"><Bot size={16} />{t('问教练')}</button>
    </header>

    {total > 0 && <div className="mb-3 flex items-center gap-3 rounded-[20px] bg-white px-4 py-3 shadow-soft">
      <span className="tabular shrink-0 text-lg">{done}<span className="text-sm text-black/35">/{total}</span></span>
      <div className="flex flex-1 gap-1">{exercises.map(exercise => <i key={exercise.id} className={`h-1.5 flex-1 rounded-full ${data.completedExercises.includes(exercise.id) ? 'bg-ember' : 'bg-black/[.08]'}`} />)}{cardio.enabled && <i className={`h-1.5 w-5 rounded-full ${data.completedCardio ? 'bg-ember' : 'bg-black/[.08]'}`} />}</div>
      <span className="shrink-0 text-xs text-black/45">{data.plan.trainingType}</span>
    </div>}

    {data.plan.warnings.map(w => <div key={w} className="mb-3 flex gap-2 rounded-[18px] bg-ember-soft px-4 py-2.5 text-xs leading-5 text-[#9a3412]"><CircleAlert size={16} className="mt-0.5 shrink-0" />{tv(w)}</div>)}

    {total === 0 ? <div className="rounded-[22px] bg-white px-5 py-8 text-center shadow-soft"><div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-paper"><Dumbbell size={20} /></div><h2 className="mt-3 font-medium">{t('今天安排恢复')}</h2><p className="mt-1 text-sm text-black/50">{t('散步 20 分钟，完成拉伸并保持蛋白质摄入。')}</p></div> :
    <div className="space-y-2">{exercises.map((exercise, index) => {
      const completed = data.completedExercises.includes(exercise.id)
      const expanded = open === exercise.id
      const log = data.exerciseLogs?.[exercise.id] || emptyLog
      const setLog = (patch: Partial<ExerciseLog>) => onLogChange(exercise.id, { ...log, ...patch })
      const logged = [log.weight && `${log.weight}`, log.reps && `×${log.reps}`, log.rpe && `RPE ${log.rpe}`].filter(Boolean).join(' ')
      return <section key={exercise.id} className={`rounded-[22px] bg-white shadow-soft transition ${expanded ? 'ring-1 ring-ink/10' : ''}`}>
        <div className="flex items-center gap-3 p-2 pr-3">
          <button onClick={() => toggleDone(exercise)} aria-label={completed ? t('撤销完成') : t('完成动作')} className={`tabular grid h-11 w-11 shrink-0 place-items-center rounded-full text-sm transition active:scale-90 ${completed ? 'bg-ember text-white' : 'border-2 border-black/10 text-black/40'}`}>{completed ? <Check size={19} strokeWidth={2.6} /> : index + 1}</button>
          <button onClick={() => setOpen(expanded ? null : exercise.id)} className="flex min-w-0 flex-1 items-center gap-2 py-1 text-left">
            <span className="min-w-0 flex-1">
              <strong className={`block truncate font-medium ${completed ? 'text-black/40 line-through decoration-black/20' : ''}`}>{tv(exercise.name)}</strong>
              <small className="block truncate text-black/45">{exercise.sets} × {exercise.reps} · {exercise.weight}{logged ? <span className="text-ember"> · {logged}</span> : ''}</small>
            </span>
            <ChevronDown size={18} className={`shrink-0 text-black/30 transition ${expanded ? 'rotate-180' : ''}`} />
          </button>
        </div>
        {expanded && <div className="px-3 pb-3">
          <p className="tabular px-1 text-[11px] text-black/45">{t('上次')} {exercise.lastWeight} · {t('目标 RPE')} 7-8 · {tv(exercise.muscle)}</p>
          <div className="mt-2 grid grid-cols-3 gap-1.5">
            <LogField label={t('重量')} value={log.weight} placeholder={exercise.weight} inputMode="decimal" onChange={value => setLog({ weight: value })} />
            <LogField label={t('次数')} value={log.reps} placeholder={exercise.reps} inputMode="numeric" onChange={value => setLog({ reps: value.replace(/[^0-9/×x ]/g, '') })} />
            <LogField label="RPE" value={log.rpe} placeholder="1-10" inputMode="numeric" onChange={value => setLog({ rpe: value.replace(/[^0-9.]/g, '').slice(0, 4) })} />
          </div>
          <div className="mt-2 flex gap-1.5">
            <ActionChip onClick={() => onLowerWeight(exercise)}><TrendingDown size={14} />{t('降重')}</ActionChip>
            <ActionChip onClick={() => onReplace(exercise)}><Repeat2 size={14} />{t('替换')}</ActionChip>
            <ActionChip onClick={() => onDetail(exercise)}><Info size={14} />{t('要领')}</ActionChip>
          </div>
          <p className="mt-2 line-clamp-2 px-1 text-xs leading-5 text-black/50">{tv(exercise.cues)}</p>
        </div>}
      </section>
    })}

    {cardio.enabled && <section className="flex items-center gap-3 rounded-[22px] bg-white p-2 pr-4 shadow-soft">
      <button onClick={onCompleteCardio} aria-label={data.completedCardio ? t('撤销完成') : t('完成有氧')} className={`grid h-11 w-11 shrink-0 place-items-center rounded-full transition active:scale-90 ${data.completedCardio ? 'bg-ember text-white' : 'border-2 border-black/10 text-black/40'}`}>{data.completedCardio ? <Check size={19} strokeWidth={2.6} /> : <Activity size={17} />}</button>
      <span className="min-w-0 flex-1 py-1"><strong className={`block truncate font-medium ${data.completedCardio ? 'text-black/40 line-through decoration-black/20' : ''}`}>{tv(cardio.type)} · {t('{n} 分钟', { n: cardio.duration })}</strong><small className="block truncate text-black/45">{t('训练后有氧')} · {tv(cardio.intensity)}</small></span>
    </section>}
    </div>}

    <button onClick={onFinish} className={`${primaryButton} mt-4 w-full`}>{done === total && total > 0 ? t('全部完成，结束并保存') : t('结束并保存训练')}</button>
    <p className="mt-2 text-center text-[11px] text-black/35">{t('点左侧圆圈完成动作，点动作名记录重量和次数')}</p>

    {coachOpen && <Modal title={t('训练实时反馈')} onClose={() => setCoachOpen(false)}>
      <p className="-mt-3 mb-3 text-xs text-black/45">{t('边练边调整重量、次数和动作')}</p>
      <div className="max-h-[45dvh] space-y-2 overflow-y-auto">{chat.map((item, index) => <div key={`${item.role}-${index}`} className={`w-fit max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-6 ${item.role === 'user' ? 'ml-auto bg-ink text-white' : 'bg-white text-black/70'}`}>{item.text}</div>)}{chatLoading && <div className="w-fit rounded-2xl bg-white px-3.5 py-2"><RefreshCw size={14} className="animate-spin text-black/40" /></div>}</div>
      <div className="mt-3 flex flex-wrap gap-1.5">{[t('这个重量太重了'), t('动作没感觉'), t('有点疼'), t('还能加重')].map(text => <button key={text} onClick={() => setChatInput(text)} className="min-h-8 rounded-full bg-white px-3 text-xs">{text}</button>)}</div>
      <div className="mt-3 flex items-center gap-2 rounded-full bg-white p-1 pl-4 shadow-soft"><input autoFocus value={chatInput} onChange={event => setChatInput(event.target.value)} onKeyDown={event => event.key === 'Enter' && sendFeedback()} className="min-h-10 min-w-0 flex-1 bg-transparent text-sm outline-none" placeholder={t('例如：高位下拉55kg只能做3次')} /><button disabled={!chatInput.trim() || chatLoading} onClick={sendFeedback} aria-label={t('发送')} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink text-white disabled:opacity-30"><ArrowUp size={17} /></button></div>
    </Modal>}
  </div>
}

function LogField({ label, value, placeholder, inputMode, onChange }: { label: string; value: string; placeholder: string; inputMode: 'decimal' | 'numeric'; onChange: (value: string) => void }) {
  return <label className="block rounded-2xl bg-paper px-3 pb-1.5 pt-1">
    <span className="block text-[10px] text-black/40">{label}</span>
    <input inputMode={inputMode} value={value} onChange={event => onChange(event.target.value)} placeholder={placeholder} className="tabular w-full bg-transparent text-sm outline-none placeholder:text-black/30" />
  </label>
}

function ActionChip({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return <button onClick={onClick} className="flex min-h-9 flex-1 items-center justify-center gap-1 rounded-full border border-black/10 text-xs active:scale-95">{children}</button>
}
