import { useEffect, useState } from 'react'
import type { AppData, Exercise, ExerciseLog, SetLog } from '../types'
import { convertLoad, weightUnitOf } from './units'

/** Current time, ticking every second while `active` (timers are stored as timestamps, so they survive reloads). */
export function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    setNow(Date.now())
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [active])
  return active ? now : Date.now()
}

/** 12:05, or 1:02:05 past an hour. */
export function fmtClock(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor(total % 3600 / 60)
  const s = total % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}

/** Whole-workout time from Start to End workout (or now, while it runs). */
export function workoutMs(data: Pick<AppData, 'workoutStartedAt' | 'workoutEndedAt'>, now = Date.now()) {
  if (!data.workoutStartedAt) return 0
  return Math.max(0, (data.workoutEndedAt || now) - data.workoutStartedAt)
}

/** Suggested rest between sets from the rep range: heavy low-rep work rests longer. */
export function restTargetMs(exercise: Exercise) {
  const top = Math.max(...(exercise.reps.match(/\d+/g) || ['10']).map(Number))
  return (top <= 8 ? 120 : top <= 12 ? 90 : 60) * 1000
}

/** Rows to show for an exercise: saved sets, or one empty row per planned set (older single-entry logs fill row 1). */
export function setsOf(exercise: Exercise, log: ExerciseLog | undefined): SetLog[] {
  if (log?.sets?.length) return log.sets
  const rows: SetLog[] = Array.from({ length: Math.max(1, exercise.sets || 1) }, () => ({ reps: '', weight: '' }))
  if (log && (log.weight || log.reps)) rows[0] = { reps: log.reps, weight: log.weight }
  return rows
}

/** Index of the first set not yet finished with the timer, or -1 when all are. */
export function nextSetIndex(exercise: Exercise, log: ExerciseLog | undefined) {
  return setsOf(exercise, log).findIndex(set => !set.doneAt)
}

/**
 * The exercise the session card works on: the one a set is running for, else the one the user
 * opened last, else the first that isn't finished.
 */
export function targetExercise(data: AppData) {
  const open = data.plan.exercises.filter(exercise => !data.completedExercises.includes(exercise.id) && nextSetIndex(exercise, data.exerciseLogs?.[exercise.id]) >= 0)
  if (data.workoutPhase?.kind === 'set') return data.plan.exercises.find(exercise => exercise.id === data.workoutPhase!.exerciseId)
  return open.find(exercise => exercise.id === data.workoutFocus) || open[0]
}

/** Perceived effort 0-10, worded like the scale on a sports watch. */
export function effortLabel(effort: number) {
  if (effort <= 0) return '完全不累'
  if (effort <= 2) return '非常轻松'
  if (effort <= 4) return '轻松'
  if (effort <= 6) return '适中'
  if (effort <= 8) return '吃力'
  if (effort === 9) return '非常吃力'
  return '极限'
}

export type SessionAction =
  | { type: 'start' }
  | { type: 'startSet'; exerciseId: string }
  | { type: 'finishSet' }
  | { type: 'skipRest' }
  | { type: 'focus'; exerciseId: string }
  | { type: 'cancelSet' }
  | { type: 'undoSet'; exerciseId: string; set: number }

/** Planned reps / weight as plain numbers, used to pre-fill a set the moment it's finished. */
export function plannedSet(exercise: Exercise, data: AppData) {
  const low = (exercise.reps.match(/\d+/) || [''])[0]
  const weight = convertLoad(exercise.weight, weightUnitOf(data.profile)).match(/[\d.]+/)?.[0] || ''
  return { reps: low, weight }
}

/** What a session button changes. Pure, so the page and App agree on the flow. */
export function sessionPatch(data: AppData, action: SessionAction, now = Date.now()): Partial<AppData> {
  if (action.type === 'cancelSet') return data.workoutPhase?.kind === 'set' ? { workoutPhase: undefined } : {}
  if (action.type === 'undoSet') {
    // a set ticked by mistake goes back to not done; its exercise is no longer complete
    const exercise = data.plan.exercises.find(item => item.id === action.exerciseId)
    if (!exercise) return {}
    const log = data.exerciseLogs?.[exercise.id] || { weight: '', reps: '', rpe: '' }
    const sets = setsOf(exercise, log).map((set, i) => i === action.set ? { ...set, doneAt: undefined, durationMs: undefined } : set)
    const phase = data.workoutPhase
    return {
      exerciseLogs: { ...data.exerciseLogs, [exercise.id]: { ...log, sets } },
      completedExercises: data.completedExercises.filter(id => id !== exercise.id),
      workoutFocus: exercise.id,
      ...(phase?.kind === 'rest' && phase.exerciseId === exercise.id && phase.set === action.set ? { workoutPhase: undefined } : {})
    }
  }
  if (action.type === 'start') return { workoutStartedAt: now, workoutEndedAt: undefined, workoutPhase: undefined }
  if (action.type === 'focus') return data.workoutPhase?.kind === 'set' ? {} : { workoutFocus: action.exerciseId }
  if (action.type === 'skipRest') return { workoutPhase: undefined }
  if (action.type === 'startSet') {
    const exercise = data.plan.exercises.find(item => item.id === action.exerciseId)
    if (!exercise) return {}
    const set = nextSetIndex(exercise, data.exerciseLogs?.[exercise.id])
    if (set < 0) return {}
    return { workoutStartedAt: data.workoutStartedAt || now, workoutEndedAt: undefined, workoutFocus: exercise.id, workoutPhase: { kind: 'set', exerciseId: exercise.id, set, since: now } }
  }
  // finishSet: stamp the set, tick the exercise off after its last set, then rest
  const phase = data.workoutPhase
  if (phase?.kind !== 'set') return {}
  const exercise = data.plan.exercises.find(item => item.id === phase.exerciseId)
  if (!exercise) return { workoutPhase: undefined }
  const log = data.exerciseLogs?.[exercise.id] || { weight: '', reps: '', rpe: '' }
  // an untouched set is logged as planned (the low end of the range, so it never triggers a load increase by itself)
  const planned = plannedSet(exercise, data)
  const sets = setsOf(exercise, log).map((set, i) => i === phase.set ? { ...set, reps: set.reps || planned.reps, weight: set.weight || planned.weight, doneAt: now, durationMs: now - phase.since } : set)
  const allDone = sets.every(set => set.doneAt)
  return {
    exerciseLogs: { ...data.exerciseLogs, [exercise.id]: { ...log, sets } },
    completedExercises: allDone && !data.completedExercises.includes(exercise.id) ? [...data.completedExercises, exercise.id] : data.completedExercises,
    workoutPhase: { kind: 'rest', exerciseId: exercise.id, set: phase.set, since: now }
  }
}
