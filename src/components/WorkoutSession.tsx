import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Minus, Plus, Undo2 } from 'lucide-react'
import { t, tv } from '../i18n'
import type { AppData, Exercise, ExerciseLog, SetLog } from '../types'
import { convertLoad, weightUnitOf } from '../services/units'
import { fmtClock, nextSetIndex, restTargetMs, sessionSnapshot, setsOf, targetExercise, useNow, workoutMs, type SessionAction, type SessionSnapshot } from '../services/timer'
import ExerciseThumb from './ExerciseThumb'
import { mediaFor } from '../data/exerciseDb'

const RING = 248
const STROKE = 14

/** Keep the summary fields in step with the sets (older screens and the AI read these). */
function withSets(log: ExerciseLog, sets: SetLog[]): ExerciseLog {
  const weights = sets.map(set => Number.parseFloat(set.weight)).filter(Number.isFinite)
  return { ...log, sets, weight: weights.length ? `${Math.max(...weights)}` : '', reps: sets.map(set => set.reps).filter(Boolean).join('/') }
}

/**
 * Full-screen timer for a running workout. Top: every exercise in order with its sets done, and
 * the one you're on with its set dots. Middle: one big ring — tap it to start a set, tap again to
 * finish it (rest then counts up against a target). Below: the set just done, adjustable with
 * +/- instead of typing, and Undo for a mistaken tap.
 */
export default function WorkoutSession({ data, onSession, onLogChange, onMinimize, onFinish }: { data: AppData; onSession: (action: SessionAction) => void; onLogChange: (id: string, log: ExerciseLog) => void; onMinimize: () => void; onFinish: () => void }) {
  const [history, setHistory] = useState<SessionSnapshot[]>([])
  const stripRef = useRef<HTMLDivElement>(null)
  const now = useNow(true)
  const unit = weightUnitOf(data.profile)
  const phase = data.workoutPhase
  const target = targetExercise(data)
  const logs = data.exerciseLogs || {}
  const since = phase ? now - phase.since : 0

  // every tap is undoable: remember the state it changed
  const act = (action: SessionAction) => { setHistory(current => [...current.slice(-19), sessionSnapshot(data)]); onSession(action) }
  const undo = () => { const last = history[history.length - 1]; if (!last) return; setHistory(current => current.slice(0, -1)); onSession({ type: 'restore', snapshot: last }) }

  const rested = phase?.kind === 'rest' ? data.plan.exercises.find(exercise => exercise.id === phase.exerciseId) : undefined
  const restTarget = rested ? restTargetMs(rested) : 0
  const inSet = phase?.kind === 'set'
  const current = inSet ? data.plan.exercises.find(exercise => exercise.id === phase.exerciseId) : target
  const currentSets = current ? setsOf(current, logs[current.id]) : []
  const setNo = inSet ? phase.set : current ? nextSetIndex(current, logs[current.id]) : -1

  // keep the exercise you're on visible in the strip
  useEffect(() => { stripRef.current?.querySelector('[data-on="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }) }, [current?.id])

  const tapRing = () => {
    if (inSet) act({ type: 'finishSet' })
    else if (target) act({ type: 'startSet', exerciseId: target.id })
    else onFinish()
  }

  // ring: a set sweeps once a minute; rest fills toward its target; idle is an empty track
  const progress = inSet ? (since % 60000) / 60000 : rested ? Math.min(1, since / Math.max(1, restTarget)) : 0
  const over = rested ? since > restTarget : false
  const radius = (RING - STROKE) / 2
  const circumference = 2 * Math.PI * radius
  const tone = inSet ? '#f15a22' : over ? '#f15a22' : '#ffffff'

  return <div className="fixed inset-0 z-[55] flex justify-center bg-ink text-white">
    <div className="flex h-dvh w-full max-w-[min(430px,100dvw)] flex-col px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
      <header className="flex items-center gap-3">
        <button onClick={onMinimize} aria-label={t('收起计时，回到计划')} className="grid h-10 w-10 place-items-center rounded-full bg-white/10"><ChevronDown size={20} /></button>
        <div className="min-w-0 flex-1 text-center"><small className="block text-[11px] text-white/45">{t('总时长')}</small><strong className="tabular text-lg font-normal">{fmtClock(workoutMs(data, now))}</strong></div>
        <button onClick={onFinish} className="h-10 rounded-full bg-white/10 px-4 text-sm">{t('结束训练')}</button>
      </header>

      <div ref={stripRef} className="scrollbar-none -mx-5 mt-4 flex gap-2 overflow-x-auto px-5">
        {data.plan.exercises.map(exercise => {
          const sets = setsOf(exercise, logs[exercise.id])
          const doneSets = sets.filter(set => set.doneAt).length
          const complete = data.completedExercises.includes(exercise.id)
          const on = current?.id === exercise.id
          const thumb = mediaFor(exercise).image
          return <button key={exercise.id} data-on={on} disabled={inSet} onClick={() => act({ type: 'focus', exerciseId: exercise.id })}
            className={`flex shrink-0 items-center gap-2 rounded-2xl p-1.5 pr-3 text-left transition ${on ? 'bg-white text-ink' : 'bg-white/[.07] text-white/70'} disabled:opacity-100`}>
            {thumb ? <img src={thumb} alt="" className="h-9 w-9 rounded-xl object-cover" /> : <ExerciseThumb name={exercise.name} muscle={exercise.muscle} equipment={exercise.equipment} size={36} className="rounded-xl" />}
            <span className="max-w-[7.5rem]"><span className="block truncate text-xs font-medium">{tv(exercise.name)}</span><small className={`tabular flex items-center gap-1 text-[11px] ${on ? 'text-black/45' : 'text-white/40'}`}>{complete ? <Check size={11} className="text-ember" /> : null}{doneSets}/{sets.length}</small></span>
          </button>
        })}
      </div>

      {current ? <div className="mt-5 text-center">
        <h2 className="truncate text-[22px] font-normal">{tv(current.name)}</h2>
        <p className="tabular mt-0.5 text-sm text-white/50">{t('{n} 组', { n: currentSets.length })} × {current.reps} · {convertLoad(current.weight, unit)}</p>
        <div className="mt-3 flex justify-center gap-1.5">{currentSets.map((set, i) => <i key={i} className={`grid h-6 w-6 place-items-center rounded-full text-[10px] not-italic ${set.doneAt ? 'bg-ember text-white' : i === setNo ? 'bg-white text-ink' : 'bg-white/10 text-white/45'}`}>{set.doneAt ? <Check size={12} strokeWidth={3} /> : i + 1}</i>)}</div>
      </div> : <div className="mt-6 text-center"><h2 className="text-[22px] font-normal">{t('所有动作都完成了')}</h2><p className="mt-1 text-sm text-white/50">{t('点圆圈结束并给这次训练打分')}</p></div>}

      <div className="flex flex-1 items-center justify-center py-4">
        <button onClick={tapRing} aria-label={inSet ? t('完成这组') : target ? t('开始第 {n} 组', { n: setNo + 1 }) : t('结束训练')} className="relative grid place-items-center rounded-full transition active:scale-[.97]" style={{ width: RING, height: RING }}>
          <svg width={RING} height={RING} className="absolute inset-0 -rotate-90">
            <circle cx={RING / 2} cy={RING / 2} r={radius} fill="none" stroke="rgba(255,255,255,.1)" strokeWidth={STROKE} />
            <circle cx={RING / 2} cy={RING / 2} r={radius} fill="none" stroke={tone} strokeWidth={STROKE} strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - progress)} style={{ transition: 'stroke-dashoffset 1s linear' }} />
          </svg>
          <span className={`absolute inset-[22px] rounded-full ${inSet ? 'bg-ember/15' : 'bg-white/[.04]'}`} />
          <span className="relative text-center">
            <small className="block text-sm text-white/55">{inSet ? t('第 {a}/{b} 组', { a: setNo + 1, b: currentSets.length }) : rested ? t('组间歇') : target ? t('准备好了') : t('完成')}</small>
            <strong className={`tabular block text-[52px] font-light leading-tight ${over ? 'text-ember' : ''}`}>{inSet || rested ? fmtClock(since) : target ? t('开始') : <Check size={56} className="mx-auto" />}</strong>
            <small className="block text-xs text-white/45">{inSet ? t('点一下完成这组') : rested ? t('建议 {t} · 点一下开始第 {n} 组', { t: fmtClock(restTarget), n: setNo + 1 }) : target ? t('点一下开始第 {n} 组', { n: setNo + 1 }) : t('点一下结束训练')}</small>
          </span>
        </button>
      </div>

      <SetEditor data={data} onLogChange={onLogChange} />

      <div className="mt-3 flex justify-center">
        <button onClick={undo} disabled={!history.length} className="flex h-10 items-center gap-1.5 rounded-full px-4 text-sm text-white/70 disabled:opacity-25"><Undo2 size={16} />{t('撤销')}</button>
      </div>
    </div>
  </div>
}

/** The set just finished (during rest), shown as two +/- steppers so nobody has to type. */
function SetEditor({ data, onLogChange }: { data: AppData; onLogChange: (id: string, log: ExerciseLog) => void }) {
  const phase = data.workoutPhase
  const exercise: Exercise | undefined = phase?.kind === 'rest' ? data.plan.exercises.find(item => item.id === phase.exerciseId) : undefined
  if (!exercise || !phase) return <div className="h-[74px]" />
  const unit = weightUnitOf(data.profile)
  const log = data.exerciseLogs?.[exercise.id] || { weight: '', reps: '', rpe: '' }
  const sets = setsOf(exercise, log)
  const set = sets[phase.set]
  if (!set) return <div className="h-[74px]" />
  const dumbbell = /哑铃|dumbbell/i.test(exercise.equipment)
  const step = unit === 'lb' ? 5 : dumbbell ? 1 : 2.5
  const edit = (patch: Partial<SetLog>) => onLogChange(exercise.id, withSets(log, sets.map((item, i) => i === phase.set ? { ...item, ...patch } : item)))
  const num = (value: string) => Number.parseFloat(value) || 0
  return <div className="rounded-[22px] bg-white/[.07] px-4 py-3">
    <p className="text-center text-[11px] text-white/45">{t('第 {n} 组实际完成（可调整）', { n: phase.set + 1 })}</p>
    <div className="mt-2 grid grid-cols-2 gap-3">
      <Stepper label={t('次')} value={set.reps} onChange={value => edit({ reps: value })} onStep={delta => edit({ reps: String(Math.max(0, num(set.reps) + delta)) })} inputMode="numeric" />
      <Stepper label={unit} value={set.weight} onChange={value => edit({ weight: value })} onStep={delta => edit({ weight: String(Math.max(0, Math.round((num(set.weight) + delta * step) * 10) / 10)) })} inputMode="decimal" />
    </div>
  </div>
}

function Stepper({ label, value, onChange, onStep, inputMode }: { label: string; value: string; onChange: (value: string) => void; onStep: (delta: number) => void; inputMode: 'numeric' | 'decimal' }) {
  return <div className="flex items-center gap-1.5">
    <button onClick={() => onStep(-1)} aria-label={`- ${label}`} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 active:scale-90"><Minus size={16} /></button>
    <label className="flex min-w-0 flex-1 items-baseline justify-center gap-1">
      <input inputMode={inputMode} value={value} onChange={event => onChange(event.target.value.replace(/[^0-9.]/g, '').slice(0, 6))} className="tabular w-full min-w-0 bg-transparent text-center text-2xl font-light outline-none" aria-label={label} />
      <span className="shrink-0 text-xs text-white/45">{label}</span>
    </label>
    <button onClick={() => onStep(1)} aria-label={`+ ${label}`} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 active:scale-90"><Plus size={16} /></button>
  </div>
}
