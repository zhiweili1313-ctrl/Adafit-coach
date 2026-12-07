export type Tab = 'home' | 'workout' | 'nutrition' | 'progress' | 'library'
export type GoalType = '减脂' | '增肌' | '增肌减脂' | '维持体型' | '提升体能'
export type TrainingType = 'Push' | 'Pull' | 'Legs' | 'Recovery' | 'Rest'

export interface Profile {
  name: string
  /** Small square JPEG data URL chosen by the user (about 10 KB). */
  avatar?: string
  gender: string
  age: number
  heightCm: number
  weightKg: number
  targetWeightKg: number
  goalType: GoalType
  goalWeeks: number
  desiredResult: string
  quickResult: boolean
  trainingLevel: string
  weeklyTrainingDays: number
  sessionDuration: number
  trainingLocation: string
  equipment: string[]
  dislikedExercises: string
  injuryNotes: string
  sleepTime: string
  wakeTime: string
  workStress: number
  dailySteps: number
  regularDiet: boolean
  eatsOutOften: boolean
  dietaryPreference: string
  dislikedFoods: string
  calorieTarget: number
  proteinTarget: number
  waterTarget: number
  /** Display units chosen in onboarding. Body data is always stored in kg / cm. */
  weightUnit?: 'kg' | 'lb'
  heightUnit?: 'cm' | 'ftin'
  carbsTarget?: number
  fatTarget?: number
  /** Why these targets were chosen (written by the AI from the questionnaire). */
  targetNote?: string
}

export interface Checkin {
  sleepHours: number
  stress: number
  fatigue: number
  hunger: number
  motivation: string
  availableMinutes: number
  soreness: string
  pain: string
  ateOut: boolean
  drankAlcohol: boolean
  wantsCardio: boolean
  cardioType: string
  waterMl: number
  note: string
}

export interface Exercise {
  id: string
  name: string
  muscle: string
  equipment: string
  difficulty: string
  risk: string
  sets: number
  reps: string
  weight: string
  lastWeight: string
  cues: string
  steps: string[]
  mistakes: string[]
  alternatives: string[]
  /** Optional licensed media URLs (library entries only). */
  image?: string
  gif?: string
  photos?: string[]
}

export interface FoodLog {
  id: string
  loggedDate?: string
  name: string
  meal: string
  amount: string
  calories: number
  protein: number
  carbs: number
  fat: number
  ateOut: boolean
  estimated?: boolean
  sourceNote?: string
}

export interface DailyPlan {
  trainingType: TrainingType
  focus: string
  coachMessage: string
  intensity: 'low' | 'medium' | 'high'
  duration: number
  reason: string
  exercises: Exercise[]
  calorieTarget: number
  proteinTarget: number
  waterTarget: number
  volumeChange: number
  minimumTask: string
  warnings: string[]
  cardio: {
    enabled: boolean
    type: string
    duration: number
    intensity: string
    target: string
  }
}

export interface ScheduleDay {
  date: string
  weekday: string
  trainingType: TrainingType
  focus: string
  duration: number
  cardioMinutes: number
  status: 'today' | 'upcoming' | 'completed' | 'rest'
  /** Planned exercises for that day (preview; the day's own plan is fine-tuned after its check-in). */
  exercises?: { name: string; sets: number; reps: string }[]
}

export interface NutritionPlan {
  summary: string
  meals: { meal: string; targetCalories: number; targetProtein: number; suggestion: string }[]
  tips: string[]
}

export interface SetLog {
  reps: string
  weight: string
  /** Set timer: when this set was finished (epoch ms) and how long it took. */
  doneAt?: number
  durationMs?: number
}

export interface ExerciseLog {
  /** Summary kept for older data and the AI: heaviest weight and reps per set. */
  weight: string
  reps: string
  rpe: string
  /** Per-set entries (newer). Missing on logs saved before set-by-set logging. */
  sets?: SetLog[]
}

/** How the user rated a finished workout (the Whoop-style check-out). */
export interface WorkoutStatus {
  /** Perceived effort 0-10. */
  effort: number
  /** Chinese source text, shown with tv(). */
  feel: string
  sore: string[]
  note?: string
  durationMs?: number
}

export interface DailyHistoryEntry {
  date: string
  checkin: Checkin
  foods: FoodLog[]
  completedExercises: string[]
  completedCardio: boolean
  plan: DailyPlan
  score: number
  exerciseLogs?: Record<string, ExerciseLog>
  /** Time the workout was finished with "结束并保存". */
  workoutFinishedAt?: string
  workoutFeedback?: string
  /** Workout timer (epoch ms): first Start, and End workout. */
  workoutStartedAt?: number
  workoutEndedAt?: number
  workoutStatus?: WorkoutStatus
}

export interface AppData {
  profile: Profile
  checkin: Checkin
  foods: FoodLog[]
  completedExercises: string[]
  completedCardio: boolean
  /** Actual weight / reps / RPE typed in during today's workout, keyed by exercise id. */
  exerciseLogs?: Record<string, ExerciseLog>
  /** Set when today's workout was finished and saved (cleared at midnight roll-over). */
  workoutFinishedAt?: string
  workoutFeedback?: string
  /** Workout timer (epoch ms): first Start, and End workout. */
  workoutStartedAt?: number
  workoutEndedAt?: number
  workoutStatus?: WorkoutStatus
  /** Live session state: a set running, or the rest after one (since = epoch ms). */
  workoutPhase?: { kind: 'set' | 'rest'; exerciseId: string; set: number; since: number }
  /** Exercise the user opened during the session; the next set comes from it. */
  workoutFocus?: string
  favoriteExercises: string[]
  /** Last lifted and next suggested weight per exercise name, learned from logged sets. */
  loadMemory?: Record<string, { top: number; next: number; unit: 'kg' | 'lb'; date: string }>
  plan: DailyPlan
  onboarded: boolean
  todayDate: string
  lastDailyPromptDate: string
  weightHistory: { date: string; weight: number; waist: number }[]
  adjustmentLogs: { date: string; reason: string; change: string }[]
  weeklySchedule: ScheduleDay[]
  dailyHistory: DailyHistoryEntry[]
}
