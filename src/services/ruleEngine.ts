import type { Checkin, DailyPlan, Profile } from '../types'
import { exercises } from '../data/exercises'
import { src } from '../i18n'
import { convertLoad, weightUnitOf } from './units'

const byIds = (ids: string[]) => exercises.filter(item => ids.includes(item.id))

/** Built-in loads are written for an ~84 kg intermediate man; scale them to this user. */
function loadFactor(profile: Profile) {
  const level = { 新手: 0.55, 练过一点: 0.7, 中级: 1, 高级: 1.2 }[profile.trainingLevel] ?? 0.8
  const sex = profile.gender === '女' ? 0.65 : profile.gender === '男' ? 1 : 0.8
  return Math.min(1.4, Math.max(0.3, (profile.weightKg || 70) / 84)) * level * sex
}
const scaleLoad = (label: string, factor: number) => /kg/i.test(label) ? label.replace(/(\d+(?:\.\d+)?)/g, n => String(Math.max(2.5, Math.round(Number(n) * factor / 2.5) * 2.5))) : label

export interface Targets {
  calories: number
  protein: number
  carbs: number
  fat: number
  water: number
  bmr: number
  maintenance: number
  /** Planned body-weight change per week in kg (negative = loss). */
  weeklyChangeKg: number
}

const round = (value: number, to: number) => Math.round(value / to) * to

/**
 * Baseline targets from the questionnaire (Mifflin-St Jeor BMR, activity from daily steps plus the
 * planned training volume, goal pace from current vs target weight over the chosen weeks).
 * The AI refines these; they are also the offline fallback and the safety bounds for the AI's numbers.
 */
export function calculateTargets(profile: Profile): Targets {
  const weight = Math.max(30, profile.weightKg || 60)
  const height = Math.max(120, profile.heightCm || 165)
  const age = Math.min(90, Math.max(14, profile.age || 28))
  const female = profile.gender === '女'
  const bmr = 10 * weight + 6.25 * height - 5 * age + (female ? -161 : profile.gender === '男' ? 5 : -78)
  const steps = profile.dailySteps || 5000
  const stepFactor = steps < 4000 ? 1.2 : steps < 7000 ? 1.3 : steps < 10000 ? 1.4 : 1.5
  // about 0.08 kcal per kg per minute of resistance training, averaged over the week
  const training = (profile.weeklyTrainingDays || 0) * (profile.sessionDuration || 0) * weight * 0.08 / 7
  const maintenance = bmr * stepFactor + training
  const floor = Math.max(bmr * 1.05, female ? 1200 : 1500)

  let calories = maintenance
  let weeklyChangeKg = 0
  const toLose = Math.max(0, weight - (profile.targetWeightKg || weight))
  const weeks = Math.max(2, profile.goalWeeks || 8)
  if (profile.goalType === '减脂') {
    const maxRate = weight * (profile.quickResult ? 0.01 : 0.007)
    const rate = Math.min(maxRate, Math.max(0.25, toLose / weeks))
    weeklyChangeKg = -rate
    calories = maintenance - Math.min(maintenance * 0.25, rate * 7700 / 7)
  } else if (profile.goalType === '增肌减脂') {
    const rate = toLose > 0 ? Math.min(weight * 0.005, Math.max(0.15, toLose / weeks)) : 0.1
    weeklyChangeKg = -rate
    calories = maintenance - Math.min(maintenance * 0.15, rate * 7700 / 7)
  } else if (profile.goalType === '增肌') {
    const surplus = profile.trainingLevel === '新手' || profile.trainingLevel === '练过一点' ? 0.1 : 0.07
    calories = maintenance * (1 + surplus + (profile.quickResult ? 0.03 : 0))
    weeklyChangeKg = Math.round(weight * (profile.quickResult ? 0.005 : 0.0035) * 100) / 100
  } else if (profile.goalType === '提升体能') {
    calories = maintenance * 1.03
  }
  calories = round(Math.max(floor, calories), 10)

  // protein from a reference weight so heavier people are not given extreme amounts
  const bmiWeight = 25 * (height / 100) ** 2
  const reference = Math.min(weight, Math.max(bmiWeight, profile.targetWeightKg || 0, weight * 0.8))
  const perKg = { 减脂: 2.0, 增肌减脂: 2.0, 增肌: 1.8, 维持体型: 1.6, 提升体能: 1.5 }[profile.goalType] ?? 1.6
  const protein = round(reference * perKg, 5)
  const fat = round(Math.max(reference * 0.7, calories * 0.25 / 9), 5)
  const carbs = round(Math.max(50, (calories - protein * 4 - fat * 9) / 4), 5)
  const trainingWater = (profile.weeklyTrainingDays || 0) * (profile.sessionDuration || 0) / 7 * 10
  const water = round(Math.min(4500, Math.max(1500, weight * 33 + trainingWater)), 100)

  return { calories, protein, carbs, fat, water, bmr: Math.round(bmr), maintenance: round(maintenance, 10), weeklyChangeKg: Math.round(weeklyChangeKg * 100) / 100 }
}

/** Keep AI-suggested targets within safe distance of the formula baseline. */
export function clampTargets(ai: Partial<Targets>, base: Targets, profile: Profile): Targets {
  const num = (value: unknown, fallback: number) => Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : fallback
  const female = profile.gender === '女'
  const floor = Math.max(base.bmr * 1.05, female ? 1200 : 1500)
  const calories = round(Math.min(base.calories * 1.15, Math.max(floor, base.calories * 0.85, num(ai.calories, base.calories))), 10)
  const protein = round(Math.min(base.protein * 1.25, Math.max(base.protein * 0.75, num(ai.protein, base.protein))), 5)
  const fat = round(Math.min(calories * 0.4 / 9, Math.max(calories * 0.2 / 9, num(ai.fat, base.fat))), 5)
  const carbs = round(Math.max(50, num(ai.carbs, (calories - protein * 4 - fat * 9) / 4)), 5)
  const water = round(Math.min(5000, Math.max(1500, num(ai.water, base.water))), 100)
  const change = Number(ai.weeklyChangeKg)
  return { ...base, calories, protein, fat, carbs, water, weeklyChangeKg: Number.isFinite(change) && Math.abs(change) <= profile.weightKg * 0.012 ? Math.round(change * 100) / 100 : base.weeklyChangeKg }
}

/** `planned` is the day's type from the calendar, so the day plan matches what the schedule shows. */
export function generateRulePlan(profile: Profile, checkin: Checkin, planned: DailyPlan['trainingType'] = 'Push'): DailyPlan {
  let trainingType: DailyPlan['trainingType'] = planned
  let intensity: DailyPlan['intensity'] = 'medium'
  let volumeChange = 0
  const reasons: string[] = []
  const warnings: string[] = []

  if (planned === 'Rest' || planned === 'Recovery') {
    intensity = 'low'
    reasons.push(planned === 'Rest' ? src('日程安排今天休息，让身体恢复') : src('日程安排今天为恢复日，做轻松活动和拉伸'))
  } else if (checkin.availableMinutes === 0 || checkin.motivation === '不想练') {
    trainingType = 'Rest'
    intensity = 'low'
    reasons.push(src('今天没有可用训练时间，训练队列顺延'))
  } else if (checkin.pain.trim()) {
    trainingType = 'Recovery'
    intensity = 'low'
    volumeChange = -40
    reasons.push(src('记录到{pain}不适，优先恢复并避开相关动作', { pain: checkin.pain }))
    warnings.push(src('若疼痛明显或持续，请停止相关动作并咨询专业人士。'))
  } else {
    if (checkin.sleepHours < 6) {
      intensity = 'low'
      volumeChange -= 20
      reasons.push(src('睡眠不足 6 小时，不建议加重量'))
    }
    if (checkin.fatigue >= 4) {
      intensity = 'low'
      volumeChange -= 20
      reasons.push(src('疲劳较高，训练量下调'))
    }
    if (checkin.availableMinutes === 20) {
      volumeChange = Math.min(volumeChange, -40)
      reasons.push(src('按 20 分钟生成保底训练'))
    }
    if (checkin.motivation === '想上强度' && checkin.fatigue <= 2 && checkin.sleepHours >= 7) {
      intensity = 'high'
      reasons.push(src('恢复良好且训练意愿强，可小幅提高强度'))
    }
  }

  const ids = trainingType === 'Push' ? ['bench', 'shoulder', 'pushdown']
    : trainingType === 'Pull' ? ['pulldown', 'row', 'curl']
    : trainingType === 'Legs' ? ['squat', 'rdl']
    : []
  const focus = trainingType === 'Push' ? '胸、肩与肱三头肌' : trainingType === 'Pull' ? '背部与肱二头肌' : trainingType === 'Legs' ? '腿部与臀部' : trainingType === 'Recovery' ? '恢复与活动度' : '休息与恢复'
  const wantsFatLoss = profile.goalType === '减脂' || profile.goalType === '增肌减脂'
  const cardioEnabled = checkin.wantsCardio && checkin.availableMinutes >= 20 && checkin.fatigue < 5 && !checkin.pain.trim()
  const cardioDuration = cardioEnabled ? (wantsFatLoss ? (checkin.fatigue >= 4 ? 10 : 20) : 10) : 0
  return {
    trainingType, focus,
    coachMessage: trainingType === 'Rest' ? src('今天优先恢复，保持饮食和步数，训练队列不会跳过。') : src('今天重点练{focus}，{extra}，按你的恢复状态稳步推进。', { focus, extra: cardioDuration ? src('再完成 {n} 分钟有氧', { n: cardioDuration }) : src('专注力量训练') }),
    intensity,
    duration: trainingType === 'Rest' ? 0 : Math.min(checkin.availableMinutes, profile.sessionDuration),
    reason: reasons.join(src('；')) || src('恢复状态稳定，按训练队列正常推进。'),
    exercises: byIds(ids).map(exercise => ({ ...exercise, weight: convertLoad(scaleLoad(exercise.weight, loadFactor(profile)), weightUnitOf(profile)), lastWeight: '—' })),
    calorieTarget: profile.calorieTarget,
    proteinTarget: profile.proteinTarget,
    waterTarget: profile.waterTarget,
    volumeChange,
    minimumTask: trainingType === 'Rest'
      ? src('蛋白质 {p}g，喝水 {w}L，散步 20 分钟。', { p: profile.proteinTarget, w: profile.waterTarget / 1000 })
      : src('蛋白质至少 {p}g，喝水 2L，完成 20 分钟保底训练。', { p: Math.round(profile.proteinTarget * 0.85 / 5) * 5 }),
    warnings,
    cardio: {
      enabled: cardioDuration > 0,
      type: checkin.cardioType || (trainingType === 'Legs' ? '健身单车' : '跑步机坡度走'),
      duration: cardioDuration,
      intensity: checkin.fatigue >= 4 ? '低强度' : '低中强度',
      target: '保持能说短句的呼吸节奏，不追求力竭'
    }
  }
}

export function dailyScore(calories: number, protein: number, water: number, completed: number, total: number, sleep: number, targets = { calories: 2300, protein: 170, water: 2500 }) {
  const calorieScore = calories <= 0 ? 0 : Math.max(0, 25 - Math.abs(calories - targets.calories) / Math.max(1, targets.calories) * 25)
  const proteinScore = Math.min(25, protein / Math.max(1, targets.protein) * 25)
  const workoutScore = total ? completed / total * 25 : 0
  const sleepScore = Math.min(15, sleep / 8 * 15)
  const waterScore = Math.min(10, water / Math.max(1, targets.water) * 10)
  return Math.round(calorieScore + proteinScore + workoutScore + sleepScore + waterScore)
}
