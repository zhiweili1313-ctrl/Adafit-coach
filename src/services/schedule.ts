import { workoutMs } from './timer'
import type { AppData, Checkin, DailyHistoryEntry, DailyPlan, FoodLog, ScheduleDay } from '../types'
import { localDateString, localWeekday, parseLocalDate } from './dateUtils'
import { dailyScore } from './ruleEngine'

export type DayKind = 'past' | 'today' | 'future'

export interface DayView {
  date: string
  weekday: string
  kind: DayKind
  schedule: ScheduleDay | null
  isRest: boolean
  history?: DailyHistoryEntry
  plan?: DailyPlan
  foods: FoodLog[]
  checkin?: Checkin
  completedExercises: string[]
  completedCardio: boolean
  /** true once the day's workout was finished with "结束并保存". */
  workoutFinished: boolean
  /** Timed workout length in ms, when the timer was used. */
  workoutMs?: number
  /** true when the day reached its goal (history score >= 80, or today's full checklist). */
  completed: boolean
  /** true when something was actually recorded for that day. */
  hasRecord: boolean
  score: number | null
  /** 0..1 share of the day's goal done (score / 100); null when nothing to measure. */
  progress: number | null
}

const dayMs = 86400000

/** Planned schedule entry for a date: exact match first, otherwise repeat the 7-day template. */
export function scheduleForDate(data: AppData, date: Date): ScheduleDay | null {
  const key = localDateString(date)
  const exact = data.weeklySchedule.find(day => day.date === key)
  if (exact) return exact
  if (!data.weeklySchedule.length) return null
  // beyond the planned days, repeat the same weekday from the plan (a weekly rhythm)
  const weekday = parseLocalDate(key).getDay()
  const sameDay = [...data.weeklySchedule].filter(day => day.date < key).sort((a, b) => b.date.localeCompare(a.date)).find(day => parseLocalDate(day.date).getDay() === weekday)
  if (sameDay) return { ...sameDay, date: key, weekday: localWeekday(date), status: sameDay.trainingType === 'Rest' ? 'rest' : 'upcoming' }
  const today = parseLocalDate(localDateString())
  const offset = Math.round((parseLocalDate(key).getTime() - today.getTime()) / dayMs)
  const len = data.weeklySchedule.length
  const template = data.weeklySchedule[((offset % len) + len) % len]
  return { ...template, date: key, weekday: localWeekday(date), status: template.trainingType === 'Rest' ? 'rest' : 'upcoming' }
}

export function todayGoalReached(data: AppData) {
  const today = localDateString()
  const protein = data.foods.filter(food => (food.loggedDate || today) === today).reduce((sum, food) => sum + food.protein, 0)
  return data.completedExercises.length >= data.plan.exercises.length && (!data.plan.cardio.enabled || data.completedCardio) && protein >= data.plan.proteinTarget && data.checkin.waterMl >= data.plan.waterTarget
}

export function dayView(data: AppData, date: Date): DayView {
  const key = localDateString(date)
  const today = localDateString()
  const kind: DayKind = key === today ? 'today' : key < today ? 'past' : 'future'
  const history = (data.dailyHistory || []).find(day => day.date === key)
  const schedule = scheduleForDate(data, date)
  if (kind === 'today') {
    const foods = data.foods.filter(food => (food.loggedDate || today) === today)
    const calories = foods.reduce((sum, food) => sum + food.calories, 0)
    const protein = foods.reduce((sum, food) => sum + food.protein, 0)
    const score = dailyScore(calories, protein, data.checkin.waterMl, data.completedExercises.length, data.plan.exercises.length, data.checkin.sleepHours, { calories: data.plan.calorieTarget, protein: data.plan.proteinTarget, water: data.plan.waterTarget })
    const hasRecord = Boolean(data.workoutFinishedAt) || foods.length > 0 || data.completedExercises.length > 0 || data.completedCardio || data.checkin.sleepHours > 0 || data.checkin.waterMl > 0
    return {
      date: key, weekday: localWeekday(date), kind, schedule, history,
      isRest: data.plan.trainingType === 'Rest',
      plan: data.plan, foods, checkin: data.checkin,
      completedExercises: data.completedExercises, completedCardio: data.completedCardio,
      workoutFinished: Boolean(data.workoutFinishedAt),
      workoutMs: data.workoutFinishedAt ? workoutMs(data) : undefined,
      completed: todayGoalReached(data) || score >= 80,
      hasRecord,
      score,
      progress: hasRecord ? Math.min(1, score / 100) : null
    }
  }
  if (history) return {
    date: key, weekday: localWeekday(date), kind, schedule, history,
    isRest: history.plan.trainingType === 'Rest',
    plan: history.plan, foods: history.foods, checkin: history.checkin,
    completedExercises: history.completedExercises, completedCardio: history.completedCardio,
    workoutFinished: Boolean(history.workoutFinishedAt),
    workoutMs: workoutMs(history),
    completed: history.score >= 80, hasRecord: true, score: history.score, progress: Math.min(1, history.score / 100)
  }
  return {
    date: key, weekday: localWeekday(date), kind, schedule,
    isRest: kind === 'future' ? schedule?.trainingType === 'Rest' : false,
    foods: [], completedExercises: [], completedCardio: false, workoutFinished: false,
    completed: false, hasRecord: false, score: null, progress: null
  }
}

/** Monday-first week containing `date`. */
export function weekDates(date: Date) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(start)
    day.setDate(start.getDate() + index)
    return day
  })
}

export function shortTrainingLabel(type?: string) {
  return { Push: '推', Pull: '拉', Legs: '腿', Recovery: '恢复', Rest: '休息' }[type || ''] || '训练'
}

/** Monday dates for a run of weeks: `back` weeks before the current one up to `ahead` after it, stretched to include `include` dates. */
export function weekStarts(back: number, ahead: number, include: string[] = []) {
  const thisMonday = weekDates(new Date())[0]
  const offsets = include.map(date => Math.round((weekDates(parseLocalDate(date))[0].getTime() - thisMonday.getTime()) / (7 * dayMs)))
  const from = Math.max(-104, Math.min(-back, ...offsets))
  const to = Math.min(104, Math.max(ahead, ...offsets))
  return Array.from({ length: to - from + 1 }, (_, index) => {
    const monday = new Date(thisMonday)
    monday.setDate(thisMonday.getDate() + (from + index) * 7)
    return monday
  })
}

export function weekIndexOf(weeks: Date[], date: string) {
  const monday = localDateString(weekDates(parseLocalDate(date))[0])
  return Math.max(0, weeks.findIndex(week => localDateString(week) === monday))
}
