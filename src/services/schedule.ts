import type { AppData, Checkin, DailyHistoryEntry, DailyPlan, FoodLog, ScheduleDay } from '../types'
import { localDateString, localWeekday, parseLocalDate } from './dateUtils'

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
  /** true when the day reached its goal (history score >= 80, or today's full checklist). */
  completed: boolean
  /** true when something was actually recorded for that day. */
  hasRecord: boolean
  score: number | null
}

const dayMs = 86400000

/** Planned schedule entry for a date: exact match first, otherwise repeat the 7-day template. */
export function scheduleForDate(data: AppData, date: Date): ScheduleDay | null {
  const key = localDateString(date)
  const exact = data.weeklySchedule.find(day => day.date === key)
  if (exact) return exact
  if (!data.weeklySchedule.length) return null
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
    return {
      date: key, weekday: localWeekday(date), kind, schedule, history,
      isRest: data.plan.trainingType === 'Rest',
      plan: data.plan, foods, checkin: data.checkin,
      completedExercises: data.completedExercises, completedCardio: data.completedCardio,
      completed: todayGoalReached(data),
      hasRecord: foods.length > 0 || data.completedExercises.length > 0 || data.checkin.sleepHours > 0 || data.checkin.waterMl > 0,
      score: null
    }
  }
  if (history) return {
    date: key, weekday: localWeekday(date), kind, schedule, history,
    isRest: history.plan.trainingType === 'Rest',
    plan: history.plan, foods: history.foods, checkin: history.checkin,
    completedExercises: history.completedExercises, completedCardio: history.completedCardio,
    completed: history.score >= 80, hasRecord: true, score: history.score
  }
  return {
    date: key, weekday: localWeekday(date), kind, schedule,
    isRest: kind === 'future' ? schedule?.trainingType === 'Rest' : false,
    foods: [], completedExercises: [], completedCardio: false,
    completed: false, hasRecord: false, score: null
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
