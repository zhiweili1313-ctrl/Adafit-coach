import { useEffect, useState } from 'react'
import type { AppData, ExerciseLog } from '../types'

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

/** Time spent on one exercise: finished stretches plus the one running now. */
export function exerciseMs(log: ExerciseLog | undefined, now = Date.now()) {
  if (!log) return 0
  return (log.timeMs || 0) + (log.startedAt ? Math.max(0, now - log.startedAt) : 0)
}

/** Whole-workout time from the first Start to End workout (or now, while it runs). */
export function workoutMs(data: Pick<AppData, 'workoutStartedAt' | 'workoutEndedAt'>, now = Date.now()) {
  if (!data.workoutStartedAt) return 0
  return Math.max(0, (data.workoutEndedAt || now) - data.workoutStartedAt)
}

/** Id of the exercise whose timer is running, if any. */
export function runningExercise(logs: Record<string, ExerciseLog> | undefined) {
  return Object.entries(logs || {}).find(([, log]) => log.startedAt)?.[0]
}

/** Stop a running exercise timer, folding the elapsed time into timeMs. */
export function stopLog(log: ExerciseLog, now = Date.now()): ExerciseLog {
  if (!log.startedAt) return log
  return { ...log, timeMs: (log.timeMs || 0) + Math.max(0, now - log.startedAt), startedAt: undefined }
}

/** Every running exercise timer stopped. */
export function stopAll(logs: Record<string, ExerciseLog> | undefined, now = Date.now()) {
  return Object.fromEntries(Object.entries(logs || {}).map(([id, log]) => [id, stopLog(log, now)]))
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
