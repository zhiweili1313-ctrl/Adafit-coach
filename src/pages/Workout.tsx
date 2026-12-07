import { t, tv } from '../i18n'
import { Activity, ArrowUp, Bot, Check, ChevronDown, Dumbbell, Info, Lightbulb, Play, Plus, RefreshCw, Repeat2, Square, TrendingDown, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { AppData, Exercise, ExerciseLog, SetLog } from '../types'
import { Modal, primaryButton } from '../components/ui'
import ExerciseThumb from '../components/ExerciseThumb'
import { loadExerciseDb, mediaFor } from '../data/exerciseDb'
import { convertLoad, weightUnitOf, type WeightUnit } from '../services/units'
import { fmtClock, nextSetIndex, restTargetMs, setsOf, targetExercise, useNow, workoutMs, type SessionAction } from '../services/timer'

const emptyLog: ExerciseLog = { weight: '', reps: '', rpe: '' }

/** Keep the summary fields in step with the sets (older screens and the AI read these). */
function withSets(log: ExerciseLog, sets: SetLog[]): ExerciseLog {
  const weights = sets.map(set => Number.parseFloat(set.weight)).filter(Number.isFinite)
  return { ...log, sets, weight: weights.length ? `${Math.max(...weights)}` : '', reps: sets.map(set => set.reps).filter(Boolean).join('/') }
}

/**
 * Workout page: progress + coach note on top, then one card per exercise. Each card collapses
 * to a single row (thumbnail, name, sets done); expanded it shows the plan hint, a set-by-set
 * reps/weight table with add/remove, RPE, and Lighter / Swap / How-to. Tap the circle to finish.
 */
export default function Workout({ data, onComplete, onCompleteCardio, onLowerWeight, onReplace, onDetail, onLiveFeedback, onFinish, onLogChange, onSession }: { data: AppData; onComplete: (id: string) => void; onCompleteCardio: () => void; onLowerWeight: (exercise: Exercise) => void; onReplace: (exercise: Exercise) => void; onDetail: (exercise: Exercise) => void; onLiveFeedback: (message: string) => Promise<string>; onFinish: () => void; onLogChange: (id: string, log: ExerciseLog) => void; onSession: (action: SessionAction) => void }) {
  const exercises = data.plan.exercises
  const firstOpen = exercises.find(exercise => !data.completedExercises.includes(exercise.id))?.id
  const [openId, setOpenId] = useState<string | undefined>(firstOpen)
  const [showNote, setShowNote] = useState(false)
  const [coachOpen, setCoachOpen] = useState(false)
  const [chatInput, setChatInput] = useState('')
  const [chat, setChat] = useState<{ role: 'user' | 'coach'; text: string }[]>([{ role: 'coach', text: t('训练中遇到重量、动作感觉或疼痛问题，直接告诉我。') }])
  const [chatLoading, setChatLoading] = useState(false)
  const [, setLibraryReady] = useState(false)
  // exercise photos for AI-built plans are found by name, which needs the library index
  useEffect(() => { loadExerciseDb().then(() => setLibraryReady(true)).catch(() => {}) }, [])
  const done = data.completedExercises.length
  const total = exercises.length
  const cardio = data.plan.cardio
  const unit = weightUnitOf(data.profile)
  const finished = Boolean(data.workoutFinishedAt)
  const started = Boolean(data.workoutStartedAt) && !finished
  const phase = data.workoutPhase
  const target = targetExercise(data)
  const now = useNow(started)
  // keep the exercise the session is on opened, so its sets are in view
  useEffect(() => { if (started && target) setOpenId(target.id) }, [started, target?.id])

  const sendFeedback = async () => {
    const text = chatInput.trim()
    if (!text || chatLoading) return
    setChat(current => [...current, { role: 'user', text }])
    setChatInput(''); setChatLoading(true)
    try { const reply = await onLiveFeedback(text); setChat(current => [...current, { role: 'coach', text: reply }]) }
    catch { setChat(current => [...current, { role: 'coach', text: t('分析失败，请稍后再试。') }]) }
    finally { setChatLoading(false) }
  }

  const toggleOpen = (id: string) => {
    if (started) onSession({ type: 'focus', exerciseId: id })
    setOpenId(current => current === id ? undefined : id)
  }

  const toggleDone = (exercise: Exercise) => {
    const finishing = !data.completedExercises.includes(exercise.id)
    onComplete(exercise.id)
    if (finishing) setOpenId(exercises.find(item => item.id !== exercise.id && !data.completedExercises.includes(item.id))?.id)
  }

  return <div>
    <header className="mb-3 flex items-start justify-between gap-3 pt-1">
      <div className="min-w-0">
        <h1 className="text-[26px] font-normal leading-tight tracking-tight">{t('今日训练')}</h1>
        <p className="mt-0.5 truncate text-sm text-black/45">{tv(data.plan.focus)} · {t('{n} 分钟', { n: data.plan.duration })}{cardio.enabled ? t(' · 有氧 {n} 分钟', { n: cardio.duration }) : ''}</p>
      </div>
      <button onClick={() => setCoachOpen(true)} className="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-ink px-4 text-sm text-white active:scale-95"><Bot size={16} />{t('问教练')}</button>
    </header>

    {started && total > 0 && <SessionCard data={data} target={target} now={now} unit={unit} onSession={onSession} onFinish={onFinish} onLogChange={onLogChange} />}
    {!started && !finished && total > 0 && <div className="mb-3">
      <button onClick={() => onSession({ type: 'start' })} className={`${primaryButton} flex w-full items-center justify-center gap-2`}><Play size={16} fill="currentColor" />{t('开始训练')}</button>
      <button onClick={onFinish} className="mx-auto mt-2 block text-xs text-black/40">{t('已经练完了？不计时直接保存')}</button>
    </div>}
    {finished && <button onClick={onFinish} className="mb-3 flex w-full items-center gap-3 rounded-[20px] bg-ember px-4 py-3 text-left text-white shadow-soft active:scale-[.99]"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/20"><Check size={18} strokeWidth={2.6} /></span><span className="min-w-0 flex-1"><strong className="block font-medium">{t('今日训练已完成并保存')}</strong><small className="text-white/75">{workoutMs(data) ? `${t('用时')} ${fmtClock(workoutMs(data))} · ` : ''}{t('点这里查看今日总结')}</small></span></button>}

    {!started && <section className="mb-3 rounded-[20px] bg-white px-4 py-3 shadow-soft">
      {total > 0 && <div className="flex items-center gap-3">
        <span className="tabular shrink-0 text-lg">{done}<span className="text-sm text-black/35">/{total}</span></span>
        <div className="flex flex-1 gap-1">{exercises.map(exercise => <i key={exercise.id} className={`h-1.5 flex-1 rounded-full ${data.completedExercises.includes(exercise.id) ? 'bg-ember' : 'bg-black/[.08]'}`} />)}{cardio.enabled && <i className={`h-1.5 w-5 rounded-full ${data.completedCardio ? 'bg-ember' : 'bg-black/[.08]'}`} />}</div>
        <span className="shrink-0 text-xs text-black/45">{data.plan.trainingType}</span>
      </div>}
      <button onClick={() => setShowNote(value => !value)} className={`flex w-full items-start gap-2 text-left ${total > 0 ? 'mt-2.5 border-t border-black/[.05] pt-2.5' : ''}`}>
        <Lightbulb size={15} className="mt-0.5 shrink-0 text-ember" />
        <span className="min-w-0 flex-1 text-xs leading-5 text-black/60"><span className={showNote ? '' : 'line-clamp-1'}>{tv(data.plan.coachMessage)}</span>{showNote && <span className="mt-1 block text-black/40">{t('调整依据：')}{tv(data.plan.reason)}</span>}{showNote && data.plan.warnings.map(w => <span key={w} className="mt-1 block text-black/40">{tv(w)}</span>)}</span>
        <ChevronDown size={14} className={`mt-0.5 shrink-0 text-black/30 transition ${showNote ? 'rotate-180' : ''}`} />
      </button>
    </section>}

    {total === 0 ? <div className="rounded-[22px] bg-white px-5 py-8 text-center shadow-soft"><div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-paper"><Dumbbell size={20} /></div><h2 className="mt-3 font-medium">{t('今天安排恢复')}</h2><p className="mt-1 text-sm text-black/50">{t('散步 20 分钟，完成拉伸并保持蛋白质摄入。')}</p></div> : <>
    <div className="space-y-2">{exercises.map((exercise, index) => {
      const completed = data.completedExercises.includes(exercise.id)
      const expanded = openId === exercise.id
      const log = data.exerciseLogs?.[exercise.id] || emptyLog
      const sets = setsOf(exercise, log)
      const timed = sets.filter(set => set.doneAt).length
      const filled = sets.filter(set => set.doneAt || set.reps || set.weight).length
      const saveSets = (next: SetLog[]) => onLogChange(exercise.id, withSets(log, next))
      const editSet = (row: number, patch: Partial<SetLog>) => saveSets(sets.map((set, i) => i === row ? { ...set, ...patch } : set))
      const thumb = mediaFor(exercise).image
      const isTarget = started && target?.id === exercise.id
      const activeRow = phase?.kind === 'set' && phase.exerciseId === exercise.id ? phase.set : -1
      return <section key={exercise.id} className={`overflow-hidden rounded-[22px] bg-white shadow-soft ${isTarget ? 'ring-2 ring-ember/60' : ''}`}>
        <div className="flex items-center gap-3 p-2 pr-3">
          <div className="relative shrink-0">
            {thumb ? <img src={thumb} alt="" loading="lazy" className="h-14 w-14 rounded-[16px] object-cover" /> : <ExerciseThumb name={exercise.name} muscle={exercise.muscle} equipment={exercise.equipment} size={56} className="rounded-[16px]" />}
            <button onClick={() => toggleDone(exercise)} aria-label={completed ? t('撤销完成') : t('完成动作')} className={`absolute -bottom-1 -right-1 grid h-7 w-7 place-items-center rounded-full text-[11px] ring-2 ring-white transition active:scale-90 ${completed ? 'bg-ember text-white' : 'bg-white text-black/45 shadow-soft'}`}>{completed ? <Check size={15} strokeWidth={2.8} /> : index + 1}</button>
          </div>
          <button onClick={() => toggleOpen(exercise.id)} className="flex min-w-0 flex-1 items-center gap-2 py-1 text-left">
            <span className="min-w-0 flex-1">
              <strong className={`block truncate font-medium ${completed ? 'text-black/40 line-through decoration-black/20' : ''}`}>{tv(exercise.name)}</strong>
              <small className="block truncate text-black/45">{filled ? <span className="text-ember">{t('{a}/{b} 组', { a: Math.max(timed, filled), b: sets.length })}</span> : t('{n} 组', { n: sets.length })} × {exercise.reps} · {convertLoad(exercise.weight, unit)}</small>
            </span>
            <ChevronDown size={18} className={`shrink-0 text-black/30 transition ${expanded ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {expanded && <div className="border-t border-black/[.05] px-3 pb-3 pt-2">
          <div className="grid grid-cols-[28px_1fr_1fr_32px] items-center gap-x-2 gap-y-1.5 text-[10px] uppercase tracking-wide text-black/40">
            <span />
            <span className="px-1">{t('次数')}</span>
            <span className="px-1">{t('重量 ({u})', { u: unit })}</span>
            <span />
            {sets.map((set, row) => <SetRow key={row} index={row} set={set} active={row === activeRow} repsHint={exercise.reps} weightHint={convertLoad(exercise.weight, unit).replace(/\s*(kg|lb)s?$/i, '')} onChange={patch => editSet(row, patch)} onRemove={sets.length > 1 && row !== activeRow ? () => saveSets(sets.filter((_, i) => i !== row)) : undefined} />)}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <button onClick={() => saveSets([...sets, { reps: '', weight: sets[sets.length - 1]?.weight || '' }])} className="flex h-9 items-center gap-1 rounded-full px-2 text-xs font-medium"><Plus size={15} />{t('添加一组')}</button>
            <label className="ml-auto flex h-9 items-center gap-2 rounded-full bg-paper pl-3 pr-1 text-xs text-black/45">RPE<input inputMode="numeric" value={log.rpe} onChange={event => onLogChange(exercise.id, { ...withSets(log, sets), rpe: event.target.value.replace(/[^0-9.]/g, '').slice(0, 4) })} placeholder="1-10" className="tabular h-7 w-12 rounded-full bg-white text-center text-sm text-ink outline-none placeholder:text-black/25" /></label>
          </div>
          <p className="mt-2 flex gap-1.5 rounded-2xl bg-mist px-3 py-2 text-xs leading-5 text-mist-ink"><Lightbulb size={14} className="mt-0.5 shrink-0" />{tv(exercise.cues)}</p>
          <div className="mt-2 flex gap-1.5">
            <ActionChip onClick={() => onLowerWeight(exercise)}><TrendingDown size={14} />{t('降重')}</ActionChip>
            <ActionChip onClick={() => onReplace(exercise)}><Repeat2 size={14} />{t('替换')}</ActionChip>
            <ActionChip onClick={() => onDetail(exercise)}><Info size={14} />{t('要领')}</ActionChip>
          </div>
        </div>}
      </section>
    })}

    {cardio.enabled && <section className="flex items-center gap-3 rounded-[22px] bg-white p-2 pr-4 shadow-soft">
      <button onClick={onCompleteCardio} aria-label={data.completedCardio ? t('撤销完成') : t('完成有氧')} className={`grid h-14 w-14 shrink-0 place-items-center rounded-[16px] transition active:scale-90 ${data.completedCardio ? 'bg-ember text-white' : 'bg-paper text-black/45'}`}>{data.completedCardio ? <Check size={20} strokeWidth={2.6} /> : <Activity size={19} />}</button>
      <span className="min-w-0 flex-1 py-1"><strong className={`block truncate font-medium ${data.completedCardio ? 'text-black/40 line-through decoration-black/20' : ''}`}>{tv(cardio.type)} · {t('{n} 分钟', { n: cardio.duration })}</strong><small className="block truncate text-black/45">{t('训练后有氧')} · {tv(cardio.intensity)} · {tv(cardio.target)}</small></span>
    </section>}
    </div>

    </>}

    {coachOpen && <Modal title={t('训练实时反馈')} onClose={() => setCoachOpen(false)}>
      <p className="-mt-3 mb-3 text-xs text-black/45">{t('边练边调整重量、次数和动作')}</p>
      <div className="max-h-[45dvh] space-y-2 overflow-y-auto">{chat.map((item, index) => <div key={`${item.role}-${index}`} className={`w-fit max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-6 ${item.role === 'user' ? 'ml-auto bg-ink text-white' : 'bg-white text-black/70'}`}>{item.text}</div>)}{chatLoading && <div className="w-fit rounded-2xl bg-white px-3.5 py-2"><RefreshCw size={14} className="animate-spin text-black/40" /></div>}</div>
      <div className="mt-3 flex flex-wrap gap-1.5">{[t('这个重量太重了'), t('动作没感觉'), t('有点疼'), t('还能加重')].map(text => <button key={text} onClick={() => setChatInput(text)} className="min-h-8 rounded-full bg-white px-3 text-xs">{text}</button>)}</div>
      <div className="mt-3 flex items-center gap-2 rounded-full bg-white p-1 pl-4 shadow-soft"><input autoFocus value={chatInput} onChange={event => setChatInput(event.target.value)} onKeyDown={event => event.key === 'Enter' && sendFeedback()} className="min-h-10 min-w-0 flex-1 bg-transparent text-sm outline-none" placeholder={t('例如：高位下拉55kg只能做3次')} /><button disabled={!chatInput.trim() || chatLoading} onClick={sendFeedback} aria-label={t('发送')} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink text-white disabled:opacity-30"><ArrowUp size={17} /></button></div>
    </Modal>}
  </div>
}

/**
 * The one control panel while training, pinned to the top: total time and End, then the step
 * you're on: start the next set, a running set to finish, or the rest between sets (with a
 * place to jot down the reps just done).
 */
function SessionCard({ data, target, now, unit, onSession, onFinish, onLogChange }: { data: AppData; target?: Exercise; now: number; unit: WeightUnit; onSession: (action: SessionAction) => void; onFinish: () => void; onLogChange: (id: string, log: ExerciseLog) => void }) {
  const phase = data.workoutPhase
  const elapsed = workoutMs(data, now)
  const since = phase ? now - phase.since : 0
  const nextSet = target ? nextSetIndex(target, data.exerciseLogs?.[target.id]) : -1
  const setCount = target ? setsOf(target, data.exerciseLogs?.[target.id]).length : 0
  const rested = phase?.kind === 'rest' ? data.plan.exercises.find(exercise => exercise.id === phase.exerciseId) : undefined
  const restTarget = rested ? restTargetMs(rested) : 0
  const restLog = rested ? data.exerciseLogs?.[rested.id] || emptyLog : emptyLog
  const restSets = rested ? setsOf(rested, restLog) : []
  const justDone = phase?.kind === 'rest' ? restSets[phase.set] : undefined
  const editJustDone = (patch: Partial<SetLog>) => rested && phase && onLogChange(rested.id, withSets(restLog, restSets.map((set, i) => i === phase.set ? { ...set, ...patch } : set)))
  const big = 'flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full px-5 text-sm font-medium active:scale-95'

  return <section className="sticky top-2 z-20 mb-3 rounded-[22px] bg-ink p-4 text-white shadow-soft">
    <div className="flex items-center gap-2 text-xs text-white/55">
      <i className="h-2 w-2 animate-pulse rounded-full bg-ember" />
      <span>{t('总时长')}</span><span className="tabular text-sm text-white">{fmtClock(elapsed)}</span>
      {target && <button onClick={onFinish} className="ml-auto rounded-full bg-white/10 px-3 py-1.5 text-white/80">{t('结束训练')}</button>}
    </div>

    {!target ? <div className="mt-3 flex items-center gap-3">
      <p className="min-w-0 flex-1 text-sm">{t('所有动作都完成了')}</p>
      <button onClick={onFinish} className={`${big} bg-ember text-white`}><Square size={13} fill="currentColor" />{t('结束训练')}</button>
    </div> : phase?.kind === 'set' ? <div className="mt-2">
      <p className="truncate text-sm text-white/70">{tv(target.name)} · {t('第 {a}/{b} 组', { a: phase.set + 1, b: setCount })}</p>
      <div className="mt-1 flex items-center gap-3">
        <strong className="tabular min-w-0 flex-1 text-[34px] font-normal leading-none">{fmtClock(since)}</strong>
        <button onClick={() => onSession({ type: 'finishSet' })} className={`${big} bg-white text-ink`}><Square size={13} fill="currentColor" />{t('完成这组')}</button>
      </div>
    </div> : <div className="mt-2">
      {phase?.kind === 'rest' && <>
        <div className="flex items-baseline gap-2">
          <span className="text-sm text-white/70">{t('组间歇')}</span>
          <strong className={`tabular text-[34px] font-normal leading-none ${since > restTarget ? 'text-ember' : ''}`}>{fmtClock(since)}</strong>
          <span className="tabular text-xs text-white/45">/ {fmtClock(restTarget)}</span>
        </div>
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-ember transition-[width] duration-1000 ease-linear" style={{ width: `${Math.min(100, since / Math.max(1, restTarget) * 100)}%` }} /></div>
        {justDone && <div className="mt-3 flex items-center gap-2 text-xs text-white/55">
          <span className="shrink-0">{t('刚才第 {n} 组', { n: phase.set + 1 })}</span>
          <input inputMode="numeric" aria-label={t('次数')} value={justDone.reps} onChange={event => editJustDone({ reps: event.target.value.replace(/[^0-9]/g, '').slice(0, 3) })} placeholder={rested?.reps} className="tabular h-9 w-16 min-w-0 rounded-xl bg-white/10 text-center text-sm text-white outline-none placeholder:text-white/30" />
          <span>{t('次')}</span>
          <input inputMode="decimal" aria-label={t('重量')} value={justDone.weight} onChange={event => editJustDone({ weight: event.target.value.replace(/[^0-9.]/g, '').slice(0, 6) })} placeholder={rested ? convertLoad(rested.weight, unit).replace(/\s*(kg|lb)s?$/i, '') : ''} className="tabular h-9 w-16 min-w-0 rounded-xl bg-white/10 text-center text-sm text-white outline-none placeholder:text-white/30" />
          <span>{unit}</span>
        </div>}
      </>}
      <div className="mt-3 flex items-center gap-3">
        <p className="min-w-0 flex-1 text-sm leading-5"><span className="block truncate">{tv(target.name)}</span><small className="text-white/55">{phase?.kind === 'rest' && rested?.id !== target.id ? t('下一个动作') : t('第 {a}/{b} 组', { a: nextSet + 1, b: setCount })}</small></p>
        <button onClick={() => onSession({ type: 'startSet', exerciseId: target.id })} className={`${big} bg-ember text-white`}><Play size={14} fill="currentColor" />{t('开始第 {n} 组', { n: nextSet + 1 })}</button>
      </div>
    </div>}
  </section>
}

function SetRow({ index, set, active, repsHint, weightHint, onChange, onRemove }: { index: number; set: SetLog; active: boolean; repsHint: string; weightHint: string; onChange: (patch: Partial<SetLog>) => void; onRemove?: () => void }) {
  const field = `tabular h-10 w-full min-w-0 rounded-xl px-3 text-sm normal-case tracking-normal text-ink outline-none placeholder:text-black/25 focus:bg-white focus:ring-1 focus:ring-ink/20 ${active ? 'bg-ember/10' : 'bg-paper'}`
  return <>
    <span className="grid place-items-center text-sm normal-case tracking-normal text-black/40">{set.doneAt ? <Check size={16} strokeWidth={2.6} className="text-ember" /> : active ? <i className="h-2.5 w-2.5 animate-pulse rounded-full bg-ember" /> : <span className="tabular">{index + 1}</span>}</span>
    <input inputMode="numeric" aria-label={t('第 {n} 组次数', { n: index + 1 })} value={set.reps} onChange={event => onChange({ reps: event.target.value.replace(/[^0-9]/g, '').slice(0, 3) })} placeholder={repsHint} className={field} />
    <input inputMode="decimal" aria-label={t('第 {n} 组重量', { n: index + 1 })} value={set.weight} onChange={event => onChange({ weight: event.target.value.replace(/[^0-9.]/g, '').slice(0, 6) })} placeholder={weightHint} className={field} />
    {onRemove ? <button onClick={onRemove} aria-label={t('删除第 {n} 组', { n: index + 1 })} className="grid h-8 w-8 place-items-center rounded-full text-black/35 active:bg-paper"><X size={16} /></button> : <span />}
  </>
}

function ActionChip({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return <button onClick={onClick} className="flex min-h-9 flex-1 items-center justify-center gap-1 rounded-full border border-black/10 text-xs active:scale-95">{children}</button>
}
