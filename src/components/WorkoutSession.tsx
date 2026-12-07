import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Minus, Plus, RotateCcw, Trash2, X } from 'lucide-react'
import { t, tv } from '../i18n'
import type { AppData, Exercise, ExerciseLog, SetLog } from '../types'
import { convertLoad, weightUnitOf } from '../services/units'
import { fmtClock, nextSetIndex, plannedSet, restTargetMs, setsOf, targetExercise, useNow, workoutMs, type SessionAction } from '../services/timer'

const RING = 236
// side spacers so the first and last cards can sit in the middle (gap-3 = 12px is taken off)
const spacer = 'block w-[calc((100%_-_min(300px,78vw))/2_-_12px)] shrink-0'
const STROKE = 12
const emptyLog: ExerciseLog = { weight: '', reps: '', rpe: '' }

/** Keep the summary fields in step with the sets (older screens and the AI read these). */
function withSets(log: ExerciseLog, sets: SetLog[]): ExerciseLog {
  const weights = sets.map(set => Number.parseFloat(set.weight)).filter(Number.isFinite)
  return { ...log, sets, weight: weights.length ? `${Math.max(...weights)}` : '', reps: sets.map(set => set.reps).filter(Boolean).join('/') }
}

type SetPick = { exerciseId: string; set: number }

/**
 * Full-screen timer for a running workout.
 * Top: one card per exercise in a swipeable row — the one you're on is solid, the others frosted
 * glass — and each card fills up like a progress bar as its sets get done. Tap a set on the card
 * to edit, undo or delete it. Middle: the ring — tap to start a set, tap again to finish it;
 * rest then counts up against a target.
 */
export default function WorkoutSession({ data, onSession, onLogChange, onMinimize, onFinish }: { data: AppData; onSession: (action: SessionAction) => void; onLogChange: (id: string, log: ExerciseLog) => void; onMinimize: () => void; onFinish: () => void }) {
  const now = useNow(true)
  const unit = weightUnitOf(data.profile)
  const phase = data.workoutPhase
  const target = targetExercise(data)
  const logs = data.exerciseLogs || {}
  const since = phase ? now - phase.since : 0
  const inSet = phase?.kind === 'set'
  const current = inSet ? data.plan.exercises.find(exercise => exercise.id === phase.exerciseId) : target
  const setNo = inSet ? phase.set : current ? nextSetIndex(current, logs[current.id]) : -1
  const rested = phase?.kind === 'rest' ? data.plan.exercises.find(exercise => exercise.id === phase.exerciseId) : undefined
  const restTarget = rested ? restTargetMs(rested) : 0
  const over = rested ? since > restTarget : false

  // a set picked on a card; during rest the set just done is picked for you
  const [picked, setPicked] = useState<SetPick | null>(null)
  useEffect(() => { setPicked(phase?.kind === 'rest' ? { exerciseId: phase.exerciseId, set: phase.set } : null) }, [phase?.kind, phase?.since])

  const tapRing = () => {
    if (inSet) onSession({ type: 'finishSet' })
    else if (target) onSession({ type: 'startSet', exerciseId: target.id })
    else onFinish()
  }

  // ring: a set sweeps once a minute; rest fills toward its target; idle is an empty track
  const progress = inSet ? (since % 60000) / 60000 : rested ? Math.min(1, since / Math.max(1, restTarget)) : 0
  const radius = (RING - STROKE) / 2
  const circumference = 2 * Math.PI * radius

  return <div className="fixed inset-0 z-[55] flex justify-center overflow-hidden bg-[#e9ebee] text-ink">
    {/* soft colour behind the glass so the frosted cards read as glass. Plain gradients, not blurred
        shapes: iOS Safari draws filter: blur with hard square edges around other layers */}
    <div aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: 'radial-gradient(circle at 0% 18%, rgba(241,90,34,.20), transparent 45%), radial-gradient(circle at 100% 30%, rgba(125,190,240,.28), transparent 42%)' }} />

    <div className="relative flex h-dvh w-full max-w-[min(430px,100dvw)] flex-col pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
      <header className="flex items-center gap-3 px-5">
        <button onClick={onMinimize} aria-label={t('收起计时，回到计划')} className="grid h-10 w-10 place-items-center rounded-full bg-white/60 backdrop-blur-md"><ChevronDown size={20} /></button>
        <div className="min-w-0 flex-1 text-center"><small className="block text-[11px] text-black/45">{t('总时长')}</small><strong className="tabular text-lg font-normal">{fmtClock(workoutMs(data, now))}</strong></div>
        <button onClick={onFinish} className="h-10 rounded-full bg-white/60 px-4 text-sm backdrop-blur-md">{t('结束训练')}</button>
      </header>

      <ExerciseCards data={data} currentId={current?.id} locked={inSet} activeSet={inSet ? phase.set : -1} nextSet={setNo} picked={picked} unit={unit}
        onFocus={id => onSession({ type: 'focus', exerciseId: id })}
        onPick={pick => setPicked(prev => prev && prev.exerciseId === pick.exerciseId && prev.set === pick.set ? null : pick)}
        onAddSet={exercise => { const log = logs[exercise.id] || emptyLog; const sets = setsOf(exercise, log); onLogChange(exercise.id, withSets(log, [...sets, { reps: '', weight: sets[sets.length - 1]?.weight || '' }])) }} />

      <div className="flex flex-1 items-center justify-center py-2">
        <button onClick={tapRing} aria-label={inSet ? t('完成这组') : target ? t('开始第 {n} 组', { n: setNo + 1 }) : t('结束训练')} className="relative grid place-items-center rounded-full bg-white shadow-[0_18px_50px_rgba(0,0,0,.10)] transition active:scale-[.97]" style={{ width: RING, height: RING }}>
          <svg width={RING} height={RING} className="absolute inset-0 -rotate-90">
            <circle cx={RING / 2} cy={RING / 2} r={radius} fill="none" stroke="rgba(0,0,0,.06)" strokeWidth={STROKE} />
            {progress > 0 && <circle cx={RING / 2} cy={RING / 2} r={radius} fill="none" stroke={inSet || over ? '#f15a22' : '#141414'} strokeWidth={STROKE} strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - progress)} style={{ transition: 'stroke-dashoffset 1s linear' }} />}
          </svg>
          <span className="relative px-6 text-center">
            <small className="block text-sm text-black/45">{inSet ? t('第 {a}/{b} 组', { a: setNo + 1, b: current ? setsOf(current, logs[current.id]).length : 0 }) : rested ? t('组间歇') : target ? t('准备好了') : t('完成')}</small>
            <strong className={`tabular block text-[50px] font-light leading-tight ${inSet || over ? 'text-ember' : ''}`}>{inSet || rested ? fmtClock(since) : target ? t('开始') : <Check size={54} className="mx-auto text-ember" />}</strong>
            <small className="block text-xs text-black/40">{inSet ? t('点一下完成这组') : rested ? t('建议 {t} · 点一下开始第 {n} 组', { t: fmtClock(restTarget), n: setNo + 1 }) : target ? t('点一下开始第 {n} 组', { n: setNo + 1 }) : t('点一下结束训练')}</small>
          </span>
        </button>
      </div>

      <div className="min-h-[124px] px-5">
        {picked && <SetPanel data={data} pick={picked} onSession={onSession} onLogChange={onLogChange} onClose={() => setPicked(null)} />}
      </div>
    </div>
  </div>
}

/** Swipeable row of exercise cards; the centred one is the exercise the ring works on. */
function ExerciseCards({ data, currentId, locked, activeSet, nextSet, picked, unit, onFocus, onPick, onAddSet }: { data: AppData; currentId?: string; locked: boolean; activeSet: number; nextSet: number; picked: SetPick | null; unit: 'kg' | 'lb'; onFocus: (id: string) => void; onPick: (pick: SetPick) => void; onAddSet: (exercise: Exercise) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const settle = useRef<number | undefined>(undefined)
  const exercises = data.plan.exercises
  const logs = data.exerciseLogs || {}

  const centre = (id: string | undefined, smooth: boolean) => {
    const box = ref.current
    const el = box?.querySelector<HTMLElement>(`[data-card="${id}"]`)
    if (!el || !box) return
    box.scrollTo({ left: el.offsetLeft - (box.clientWidth - el.clientWidth) / 2, behavior: smooth ? 'smooth' : 'auto' })
  }
  // follow the session: on open jump to the exercise you're on, later glide to it when it changes
  const opened = useRef(false)
  useEffect(() => { centre(currentId, opened.current); opened.current = true }, [currentId])
  useEffect(() => () => window.clearTimeout(settle.current), [])

  const onScroll = () => {
    window.clearTimeout(settle.current)
    settle.current = window.setTimeout(() => {
      const box = ref.current
      if (!box) return
      const mid = box.scrollLeft + box.clientWidth / 2
      const cards = [...box.querySelectorAll<HTMLElement>('[data-card]')]
      const nearest = cards.reduce((best, card) => Math.abs(card.offsetLeft + card.clientWidth / 2 - mid) < Math.abs(best.offsetLeft + best.clientWidth / 2 - mid) ? card : best, cards[0])
      const id = nearest?.dataset.card
      if (!id || id === currentId) return
      // mid-set the ring stays on its exercise, so the row springs back
      if (locked) centre(currentId, true)
      else onFocus(id)
    }, 140)
  }

  return <div ref={ref} onScroll={onScroll} className="scrollbar-none relative -mb-4 mt-2 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-8 pt-3">
    <i aria-hidden className={spacer} />
    {exercises.map(exercise => {
      const sets = setsOf(exercise, logs[exercise.id])
      const done = sets.filter(set => set.doneAt).length
      const on = exercise.id === currentId
      const complete = data.completedExercises.includes(exercise.id)
      return <section key={exercise.id} data-card={exercise.id}
        className={`relative w-[min(300px,78vw)] shrink-0 snap-center overflow-hidden rounded-[24px] p-4 transition duration-300 ${on ? 'bg-white shadow-[0_10px_30px_rgba(0,0,0,.10)]' : 'scale-[.94] bg-white/40 shadow-[0_4px_20px_rgba(0,0,0,.05)] ring-1 ring-white/70 backdrop-blur-xl'}`}>
        {/* the card itself is the progress bar */}
        <div className="pointer-events-none absolute inset-y-0 left-0 bg-ember/[.12] transition-[width] duration-500" style={{ width: `${done / Math.max(1, sets.length) * 100}%` }} />
        <div className="relative">
          <div className="flex items-start justify-between gap-2">
            <h2 className="min-w-0 truncate text-[17px] font-medium">{tv(exercise.name)}</h2>
            <span className={`tabular flex shrink-0 items-center gap-0.5 text-xs ${complete ? 'text-ember' : 'text-black/40'}`}>{complete ? <Check size={14} /> : null}{done}/{sets.length}</span>
          </div>
          <p className="tabular mt-0.5 text-xs text-black/45">{exercise.reps} {t('次')} · {convertLoad(exercise.weight, unit)}</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {sets.map((set, i) => {
              const isPicked = picked?.exerciseId === exercise.id && picked.set === i
              const running = on && i === activeSet
              const isNext = on && activeSet < 0 && i === nextSet
              return <button key={i} onClick={() => onPick({ exerciseId: exercise.id, set: i })} aria-label={t('第 {n} 组', { n: i + 1 })} aria-pressed={isPicked}
                className={`tabular flex h-8 min-w-8 items-center justify-center gap-0.5 rounded-full px-2 text-xs transition active:scale-90 ${set.doneAt ? 'bg-ember text-white' : running ? 'bg-ember/15 text-ember' : isNext ? 'bg-ink text-white' : 'bg-black/[.05] text-black/50'} ${isPicked ? 'ring-2 ring-ink ring-offset-2 ring-offset-white' : ''}`}>
                {set.doneAt ? <>{set.reps || '–'}<span className="opacity-70">×</span>{set.weight || '–'}</> : running ? <i className="h-2 w-2 animate-pulse rounded-full bg-ember" /> : i + 1}
              </button>
            })}
            <button onClick={() => onAddSet(exercise)} aria-label={t('添加一组')} className="grid h-8 w-8 place-items-center rounded-full border border-dashed border-black/15 text-black/40 active:scale-90"><Plus size={15} /></button>
          </div>
        </div>
      </section>
    })}
    <i aria-hidden className={spacer} />
  </div>
}

/** Edit one set: reps and weight with +/- (no typing needed), plus undo / cancel / delete. */
function SetPanel({ data, pick, onSession, onLogChange, onClose }: { data: AppData; pick: SetPick; onSession: (action: SessionAction) => void; onLogChange: (id: string, log: ExerciseLog) => void; onClose: () => void }) {
  const exercise = data.plan.exercises.find(item => item.id === pick.exerciseId)
  if (!exercise) return null
  const unit = weightUnitOf(data.profile)
  const log = data.exerciseLogs?.[exercise.id] || emptyLog
  const sets = setsOf(exercise, log)
  const set = sets[pick.set]
  if (!set) return null
  const phase = data.workoutPhase
  const running = phase?.kind === 'set' && phase.exerciseId === exercise.id && phase.set === pick.set
  const planned = plannedSet(exercise, data)
  const dumbbell = /哑铃|dumbbell/i.test(exercise.equipment)
  const step = unit === 'lb' ? 5 : dumbbell ? 1 : 2.5
  const edit = (patch: Partial<SetLog>) => onLogChange(exercise.id, withSets(log, sets.map((item, i) => i === pick.set ? { ...item, ...patch } : item)))
  const num = (value: string, fallback: string) => Number.parseFloat(value || fallback) || 0

  return <div className="rounded-[22px] bg-white/70 p-3 shadow-[0_6px_24px_rgba(0,0,0,.06)] ring-1 ring-white/80 backdrop-blur-xl">
    <div className="flex items-center gap-2 px-1">
      <p className="min-w-0 flex-1 truncate text-xs text-black/50">{tv(exercise.name)} · {t('第 {n} 组', { n: pick.set + 1 })}{set.doneAt ? ` · ${t('已完成')}` : running ? ` · ${t('进行中')}` : ''}</p>
      {set.doneAt && <button onClick={() => { onSession({ type: 'undoSet', exerciseId: exercise.id, set: pick.set }); onClose() }} className="flex h-8 items-center gap-1 rounded-full bg-black/[.05] px-3 text-xs"><RotateCcw size={13} />{t('撤销')}</button>}
      {running && <button onClick={() => { onSession({ type: 'cancelSet' }); onClose() }} className="flex h-8 items-center gap-1 rounded-full bg-black/[.05] px-3 text-xs"><X size={13} />{t('取消这组')}</button>}
      {!set.doneAt && !running && sets.length > 1 && <button onClick={() => { onLogChange(exercise.id, withSets(log, sets.filter((_, i) => i !== pick.set))); onClose() }} aria-label={t('删除第 {n} 组', { n: pick.set + 1 })} className="grid h-8 w-8 place-items-center rounded-full bg-black/[.05] text-black/50"><Trash2 size={14} /></button>}
      <button onClick={onClose} aria-label={t('关闭')} className="grid h-8 w-8 place-items-center rounded-full text-black/40"><ChevronDown size={16} /></button>
    </div>
    <div className="mt-2 grid grid-cols-2 gap-3">
      <Stepper label={t('次')} value={set.reps || planned.reps} muted={!set.reps} onChange={value => edit({ reps: value })} onStep={delta => edit({ reps: String(Math.max(0, num(set.reps, planned.reps) + delta)) })} inputMode="numeric" />
      <Stepper label={unit} value={set.weight || planned.weight} muted={!set.weight} onChange={value => edit({ weight: value })} onStep={delta => edit({ weight: String(Math.max(0, Math.round((num(set.weight, planned.weight) + delta * step) * 10) / 10)) })} inputMode="decimal" />
    </div>
  </div>
}

function Stepper({ label, value, muted, onChange, onStep, inputMode }: { label: string; value: string; muted: boolean; onChange: (value: string) => void; onStep: (delta: number) => void; inputMode: 'numeric' | 'decimal' }) {
  return <div className="flex items-center gap-1.5">
    <button onClick={() => onStep(-1)} aria-label={`- ${label}`} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-black/[.05] active:scale-90"><Minus size={16} /></button>
    <label className="flex min-w-0 flex-1 items-baseline justify-center gap-1">
      <input inputMode={inputMode} value={value} onChange={event => onChange(event.target.value.replace(/[^0-9.]/g, '').slice(0, 6))} className={`tabular w-full min-w-0 bg-transparent text-center text-2xl font-light outline-none ${muted ? 'text-black/35' : ''}`} aria-label={label} />
      <span className="shrink-0 text-xs text-black/40">{label}</span>
    </label>
    <button onClick={() => onStep(1)} aria-label={`+ ${label}`} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-black/[.05] active:scale-90"><Plus size={16} /></button>
  </div>
}
