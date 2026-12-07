import type { AppData, DailyPlan, Exercise, ExerciseLog } from '../types'
import { loadStep, type WeightUnit } from './units'

export interface LoadRecord {
  /** Heaviest weight lifted last time, in `unit`. */
  top: number
  /** Suggested weight for next time, in `unit`. */
  next: number
  unit: WeightUnit
  date: string
}

const repRange = (reps: string) => {
  const numbers = (reps.match(/\d+/g) || []).map(Number)
  return { low: numbers[0] || 8, high: numbers[numbers.length - 1] || numbers[0] || 12 }
}

/**
 * Next suggested weight from what was actually lifted: every set at the top of the rep range
 * (and RPE 8 or less) goes up one step; a set below the range or RPE 9.5+ goes down; otherwise repeat.
 */
export function nextLoad(exercise: Exercise, log: ExerciseLog | undefined, unit: WeightUnit, date: string): LoadRecord | null {
  const sets = (log?.sets || []).filter(set => Number.parseFloat(set.weight) > 0 && Number.parseFloat(set.reps) > 0)
  if (!sets.length) return null
  const top = Math.max(...sets.map(set => Number.parseFloat(set.weight)))
  const working = sets.filter(set => Number.parseFloat(set.weight) === top)
  const { low, high } = repRange(exercise.reps)
  const rpe = Number.parseFloat(log?.rpe || '')
  const step = loadStep(unit, /哑铃|dumbbell/i.test(exercise.equipment))
  let next = top
  if (working.some(set => Number.parseFloat(set.reps) < low) || rpe >= 9.5) next = Math.max(step, top - step)
  else if (working.every(set => Number.parseFloat(set.reps) >= high) && !(rpe > 8)) next = top + step
  return { top, next, unit, date }
}

/** Records for every exercise logged today, keyed by exercise name. */
export function progressFromToday(data: AppData, unit: WeightUnit, date: string) {
  const records: Record<string, LoadRecord> = {}
  for (const exercise of data.plan.exercises) {
    const record = nextLoad(exercise, data.exerciseLogs?.[exercise.id], unit, date)
    if (record) records[exercise.name] = record
  }
  return records
}

/** Put remembered weights into a freshly generated plan (same exercise name). */
export function applyLoadMemory(plan: DailyPlan, memory: AppData['loadMemory']): DailyPlan {
  if (!memory) return plan
  return { ...plan, exercises: plan.exercises.map(exercise => {
    const record = memory[exercise.name]
    return record ? { ...exercise, weight: `${record.next} ${record.unit}`, lastWeight: `${record.top} ${record.unit}` } : exercise
  }) }
}
