import { t, tv, useLang } from './i18n'
import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { Bot, Camera, Cloud, Download, Image as ImageIcon, LogOut, RefreshCw, Save, Search, Upload } from 'lucide-react'
import type { AppData, Checkin, DailyHistoryEntry, Exercise, FoodLog, NutritionPlan, Tab } from './types'
import { cloudCacheKey, exportData, getActiveUsername, loadData, loginLocalUser, logoutLocalUser, registerLocalUser, saveData } from './services/storage'
import { generateRulePlan } from './services/ruleEngine'
import { analyzeLiveWorkoutFeedback, estimateFoodFromImage, estimateFoodNutrition, generateDailyPlan, generatePersonalTargets, generatePersonalizedNutritionPlan, generateSevenDaySchedule, generateWorkoutAdjustment, processCoachMessage, testAIConnection, type AISettings } from './services/aiCoachService'
import { supabaseEnabled } from './services/supabase'
import { supabase } from './services/supabase'
import { loadAllCloudData, saveCloudData, saveProfile, saveNutritionLog, saveDailyCheckin, saveBodyMetricsEntry, saveWorkoutSession, saveWeeklyReport, saveCoachMessage, signInWithPassword, signOut, signUpWithPassword } from './services/cloudSync'
import { formatLocalDate, localDateString, localDateTimeString, localWeekday } from './services/dateUtils'
import BottomNav from './components/BottomNav'
import Onboarding from './components/Onboarding'
import Home from './pages/Home'
import Workout from './pages/Workout'
import Nutrition from './pages/Nutrition'
import { Avatar, Card, fieldClass, Modal, primaryButton, secondaryButton, Segmented } from './components/ui'
import { squareImage } from './services/image'
import AccountGate from './components/AccountGate'
import Schedule from './components/Schedule'
import WorkoutDone from './components/WorkoutDone'
import FinishWorkout from './components/FinishWorkout'
import { sessionPatch } from './services/timer'
import { scheduleForDate } from './services/schedule'
import { applyLoadMemory, progressFromToday } from './services/progression'
import { PickerRow, Wheel, WheelGroup, range } from './components/Wheel'
import { HeightWheel, WeightWheel } from './components/BodyWheels'
import { fmtHeight, fmtWeight, heightUnitOf, lengthUnitOf, loadStep, showLength, storeLength, weightUnitOf } from './services/units'
import ExerciseThumb from './components/ExerciseThumb'
import { mediaAttribution, mediaFor, photoCredit } from './data/exerciseDb'

// charts (recharts) and the exercise library load on first visit, keeping the first screen light
const Progress = lazy(() => import('./pages/Progress'))
const Library = lazy(() => import('./pages/Library'))

type ModalName = 'checkin' | 'coach' | 'settings' | 'food' | 'detail' | 'replace' | 'report' | 'calendar' | 'finishWorkout' | 'workoutDone' | 'nutritionPlan' | 'body' | null

const emptyCheckin = (duration = 60): Checkin => ({
  sleepHours: 0,
  stress: 3,
  fatigue: 3,
  hunger: 3,
  motivation: '一般',
  availableMinutes: duration,
  soreness: '',
  pain: '',
  ateOut: false,
  drankAlcohol: false,
  wantsCardio: false,
  cardioType: '跑步机坡度走',
  waterMl: 0,
  note: ''
})

function dailyHistoryEntry(data: AppData, date: string): DailyHistoryEntry {
  const foods = data.foods.filter(food => (food.loggedDate || date) === date)
  const calories = foods.reduce((sum, food) => sum + food.calories, 0)
  const protein = foods.reduce((sum, food) => sum + food.protein, 0)
  const score = Math.min(100, Math.round(
    (data.plan.calorieTarget && calories ? Math.max(0, 1 - Math.abs(calories - data.plan.calorieTarget) / data.plan.calorieTarget) * 25 : 0) +
    (data.plan.proteinTarget ? Math.min(25, protein / data.plan.proteinTarget * 25) : 0) +
    (data.plan.exercises.length ? data.completedExercises.length / data.plan.exercises.length * 35 : 0) +
    (data.checkin.sleepHours ? Math.min(15, data.checkin.sleepHours / 8 * 15) : 0)
  ))

  return {
    date,
    checkin: data.checkin,
    foods,
    completedExercises: data.completedExercises,
    completedCardio: data.completedCardio,
    plan: data.plan,
    score,
    exerciseLogs: data.exerciseLogs || {},
    ...(data.workoutFinishedAt ? { workoutFinishedAt: data.workoutFinishedAt, workoutFeedback: data.workoutFeedback, workoutStartedAt: data.workoutStartedAt, workoutEndedAt: data.workoutEndedAt, workoutStatus: data.workoutStatus } : {})
  }
}

function rollDataToToday(data: AppData, today = localDateString()): AppData {
  if (data.todayDate === today) return { ...data, dailyHistory: data.dailyHistory || [] }
  if (!data.onboarded) return { ...data, todayDate: today, dailyHistory: data.dailyHistory || [] }

  const previousDate = data.todayDate || today
  const currentHistory = data.dailyHistory || []
  const hasDailyWork = Boolean(data.workoutFinishedAt) || data.completedExercises.length > 0 || Object.keys(data.exerciseLogs || {}).length > 0 || data.completedCardio || data.foods.some(food => (food.loggedDate || previousDate) === previousDate) || data.checkin.sleepHours > 0 || data.checkin.waterMl > 0
  const history = hasDailyWork
    ? [dailyHistoryEntry(data, previousDate), ...currentHistory.filter(day => day.date !== previousDate)].slice(0, 370)
    : currentHistory

  return {
    ...data,
    todayDate: today,
    lastDailyPromptDate: '',
    checkin: emptyCheckin(data.profile.sessionDuration),
    completedExercises: [],
    completedCardio: false,
    exerciseLogs: {},
    workoutFinishedAt: undefined,
    workoutFeedback: undefined,
    workoutStartedAt: undefined,
    workoutEndedAt: undefined,
    workoutStatus: undefined,
    workoutPhase: undefined,
    workoutFocus: undefined,
    dailyHistory: history
  }
}

function mergeCloudData(current: AppData, merged: Partial<AppData>) {
  return rollDataToToday({
    ...current,
    ...merged,
    checkin: { ...current.checkin, ...merged.checkin },
    plan: { ...current.plan, ...merged.plan, cardio: { ...current.plan.cardio, ...merged.plan?.cardio } },
    dailyHistory: merged.dailyHistory || current.dailyHistory || []
  })
}

function syncTodaySchedule(schedule: AppData['weeklySchedule'], plan: AppData['plan'], today = localDateString()) {
  const todayEntry = {
    date: today,
    weekday: localWeekday(new Date()),
    trainingType: plan.trainingType,
    focus: plan.focus,
    duration: plan.duration,
    cardioMinutes: plan.cardio.enabled ? plan.cardio.duration : 0,
    status: plan.trainingType === 'Rest' ? 'rest' as const : 'today' as const,
    exercises: plan.exercises.map(exercise => ({ name: exercise.name, sets: exercise.sets, reps: exercise.reps }))
  }

  return schedule.length
    ? [todayEntry, ...schedule.filter(day => day.date > today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6)]
    : [todayEntry]
}

export default function App() {
  const [lang, setLang] = useLang()
  const publicUserMode = import.meta.env.VITE_PUBLIC_USER_MODE === 'true'
  const [localUsername, setLocalUsername] = useState(() => getActiveUsername())
  const [data, setData] = useState<AppData>(() => loadData(getActiveUsername()))
  const [tab, setTab] = useState<Tab>('home')
  const [modal, setModal] = useState<ModalName>(null)
  const [selected, setSelected] = useState<Exercise | null>(null)
  const [selectedFood, setSelectedFood] = useState<FoodLog | null>(null)
  const [foodMeal, setFoodMeal] = useState<string | undefined>()
  const [calendarDate, setCalendarDate] = useState<string | undefined>()
  const [backToCalendar, setBackToCalendar] = useState(false)
  const [nutritionPlan, setNutritionPlan] = useState<NutritionPlan | null>(null)
  const [message, setMessage] = useState('')
  const [coachReply, setCoachReply] = useState('')
  const [loading, setLoading] = useState(false)
  // the AI plan made right after onboarding arrives in the background; this shows it's on its way
  const [planBusy, setPlanBusy] = useState(false)
  const [cloudUser, setCloudUser] = useState<{ id: string; email?: string } | null>(null)
  const [authReady, setAuthReady] = useState(!supabaseEnabled)
  const [cloudLoadFailed, setCloudLoadFailed] = useState(false)
  const [syncStatus, setSyncStatus] = useState('本地已保存')
  const [aiTestStatus, setAiTestStatus] = useState('')
  const cloudReady = useRef(false)
  /** Local cache writes for a cloud account start once its real data (cache or cloud) is loaded. */
  const localReady = useRef(false)
  const [ai, setAi] = useState<AISettings>(() => {
    try { return JSON.parse(localStorage.getItem('fit-ai-settings') || '') } catch { return { provider: 'None', apiKey: '', model: 'deepseek-chat' } }
  })
  const importRef = useRef<HTMLInputElement>(null)
  const avatarRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setData(current => rollDataToToday(current))
  }, [])

  // Cloud accounts also keep a local copy (keyed by user id) so a refresh can show their data at once.
  const storageKey = localUsername || (cloudUser ? cloudCacheKey(cloudUser.id) : '')
  useEffect(() => { if (localReady.current || !cloudUser) saveData(data, storageKey) }, [data, storageKey, cloudUser])
  useEffect(() => { window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior }) }, [tab])
  useEffect(() => {
    if (!supabase) return
    let cancelled = false
    // Load the signed-in user's data before showing anything account-specific, so a refresh never
    // flashes the first-time questionnaire with empty default data.
    const openSession = async (user: { id: string; email?: string }) => {
      const cached = loadData(cloudCacheKey(user.id))
      const hasCache = cached.onboarded
      if (hasCache) {
        localReady.current = true
        setData(rollDataToToday(cached))
        setCloudUser({ id: user.id, email: user.email })
        setAuthReady(true)
      }
      let merged: Partial<AppData> | null
      try {
        merged = await loadAllCloudData(user.id)
      } catch {
        if (cancelled) return
        setSyncStatus('等待网络恢复')
        // Cloud unreachable. With a cached copy keep working locally (cloud saving stays off until a
        // later successful load); without one, show a retry page instead of the empty questionnaire.
        if (!hasCache) { setCloudLoadFailed(true); setAuthReady(true) }
        return
      }
      if (cancelled) return
      if (merged) setData(current => mergeCloudData(current, merged))
      localReady.current = true
      cloudReady.current = true
      setCloudUser({ id: user.id, email: user.email })
      setSyncStatus('云端已同步')
      setAuthReady(true)
    }
    supabase.auth.getSession().then(({ data: sessionData }) => {
      const user = sessionData.session?.user
      if (!user) { cloudReady.current = true; setAuthReady(true); return }
      openSession(user)
    }).catch(() => { cloudReady.current = true; setAuthReady(true) })
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      const user = session?.user
      if (!user) {
        // signed out (INITIAL_SESSION without a user is handled by getSession above)
        if (event === 'SIGNED_OUT') { cloudReady.current = false; localReady.current = false; setCloudUser(null) }
        return
      }
      if (event === 'TOKEN_REFRESHED') setCloudUser(current => current ?? { id: user.id, email: user.email })
    })
    return () => { cancelled = true; listener.subscription.unsubscribe() }
  }, [])
  useEffect(() => {
    if (!cloudUser || !cloudReady.current) return
    setSyncStatus('正在同步')
    const timer = window.setTimeout(() => {
      saveCloudData(cloudUser.id, data).then(() => setSyncStatus('云端已同步')).catch(() => setSyncStatus('等待网络恢复'))
    }, 700)
    return () => window.clearTimeout(timer)
  }, [data, cloudUser])
  const update = (patch: Partial<AppData>) => setData(current => ({ ...current, ...patch }))

  if (!authReady) return <div className="grid min-h-dvh place-items-center bg-paper text-sm text-black/45">{t('正在检查登录状态...')}</div>
  if (cloudLoadFailed) return <div className="grid min-h-dvh place-items-center bg-paper px-8 text-center"><div><p className="text-lg">{t('暂时连不上云端')}</p><p className="mt-2 text-sm leading-6 text-black/50">{t('你的数据保存在云端，网络恢复后即可继续。')}</p><button onClick={() => window.location.reload()} className={`${primaryButton} mt-5 px-8`}>{t('重试')}</button></div></div>
  if (supabaseEnabled && !cloudUser) return <AccountGate cloudEnabled onLogin={async (account, password) => { const user = await signInWithPassword(account, password); if (user) { const merged = await loadAllCloudData(user.id); const base = loadData(cloudCacheKey(user.id)); setData(merged ? mergeCloudData(base, merged) : rollDataToToday(base)); localReady.current = true; cloudReady.current = true; setCloudUser({ id: user.id, email: user.email }) } }} onRegister={async (account, password, name) => { const result = await signUpWithPassword(account, password, name); if (!result.session || !result.user) throw new Error('注册成功，请先到邮箱完成验证，再返回登录'); localReady.current = true; cloudReady.current = true; setCloudUser({ id: result.user.id, email: result.user.email }); setData(current => ({ ...current, profile: { ...current.profile, name } })) }} />
  if (!supabaseEnabled && !localUsername) return <AccountGate cloudEnabled={false} onLogin={async (account, password) => { const active = await loginLocalUser(account, password); setLocalUsername(active); setData(loadData(active)) }} onRegister={async (account, password, name) => { const active = await registerLocalUser(account, password, name); setLocalUsername(active); setData(loadData(active)) }} />

  if (!data.onboarded) return <Onboarding profile={data.profile} onTargets={profile => generatePersonalTargets(profile, ai)} onComplete={async profile => {
    const todayStr = localDateString()
    const checkin = { ...data.checkin, availableMinutes: profile.sessionDuration }
    // show a plan built from the user's own numbers right away; the AI version replaces it when ready
    const ruleSchedule = await generateSevenDaySchedule(profile, checkin, {})
    const rulePlan = generateRulePlan(profile, { ...checkin, sleepHours: 7, fatigue: 2, motivation: '可以练' }, ruleSchedule[0]?.trainingType)
    update({ profile, checkin, plan: rulePlan, weeklySchedule: syncTodaySchedule(ruleSchedule, rulePlan, todayStr), weightHistory: data.weightHistory.length ? data.weightHistory : [{ date: todayStr, weight: profile.weightKg, waist: 0 }], completedExercises: [], completedCardio: false, exerciseLogs: {}, onboarded: true, todayDate: todayStr, lastDailyPromptDate: todayStr })
    if (cloudUser) {
      saveProfile(cloudUser.id, profile).catch(() => {})
      saveBodyMetricsEntry(cloudUser.id, todayStr, profile.weightKg).catch(() => {})
    }
    // the AI refinement runs after the app opens; not awaited so "进入计划" never waits on it
    setPlanBusy(true)
    ;(async () => {
      try {
        const schedule = await generateSevenDaySchedule(profile, checkin, {}, ai)
        const plan = await generateDailyPlan(profile, {}, checkin, '根据首次问卷生成初始训练、营养和饮水计划，严格使用问卷里的数据', ai, schedule[0]?.trainingType)
        // once training has started, swapping today's exercises would orphan the logged sets: keep them
        setData(current => current.workoutStartedAt || current.completedExercises.length || Object.keys(current.exerciseLogs || {}).length
          ? { ...current, weeklySchedule: syncTodaySchedule(schedule, current.plan, todayStr) }
          : { ...current, plan, weeklySchedule: syncTodaySchedule(schedule, plan, todayStr) })
      } catch { /* keep the rule-based plan */ } finally { setPlanBusy(false) }
    })()
  }} />

  const saveCheckinAndGenerate = async (checkin: AppData['checkin']) => {
    setLoading(true)
    const todayStr = localDateString()
    if (cloudUser) saveDailyCheckin(cloudUser.id, checkin, todayStr).catch(() => {})
    // once today's training has started, a new plan would wipe the logged sets and strand the timer
    const started = data.workoutStartedAt || data.workoutFinishedAt || data.completedExercises.length
      || Object.values(data.exerciseLogs || {}).some(log => log.reps || log.weight || log.sets?.some(set => set.doneAt || set.reps || set.weight))
    if (started) {
      update({ checkin, lastDailyPromptDate: todayStr })
      alert(t('今天的训练已经开始，计划保持不变；新的状态已保存。'))
      setModal(null)
      setLoading(false)
      return
    }
    try {
      const plan = applyLoadMemory(await generateDailyPlan(data.profile, { foods: data.foods, weights: data.weightHistory, previousPlan: data.plan, recentLoads: data.loadMemory }, checkin, '根据我刚更新的今日状态重新生成今天的训练和有氧计划，recentLoads 是用户最近实际完成的重量和下次建议重量', ai, scheduleForDate(data, new Date())?.trainingType), data.loadMemory)
      // keep the calendar stable day to day; only plan a new week when fewer than 3 days are left
      const ahead = new Date(); ahead.setDate(ahead.getDate() + 3)
      const needsNewWeek = !data.weeklySchedule.some(day => day.date >= localDateString(ahead))
      const weeklySchedule = syncTodaySchedule(needsNewWeek ? await generateSevenDaySchedule(data.profile, checkin, { foods: data.foods, weights: data.weightHistory }, ai) : data.weeklySchedule, plan, todayStr)
      update({ checkin, plan, weeklySchedule, completedExercises: [], completedCardio: false, exerciseLogs: {}, todayDate: todayStr, lastDailyPromptDate: todayStr, adjustmentLogs: [...data.adjustmentLogs, { date: localDateTimeString(), reason: t('今日状态更新'), change: `${plan.trainingType} / ${plan.intensity} / 有氧${plan.cardio.duration}分钟` }] })
      setModal(null)
    } catch (error) {
      const fallbackPlan = applyLoadMemory(generateRulePlan(data.profile, checkin, scheduleForDate(data, new Date())?.trainingType), data.loadMemory)
      update({ checkin, plan: fallbackPlan, weeklySchedule: syncTodaySchedule(data.weeklySchedule, fallbackPlan, todayStr), completedExercises: [], completedCardio: false, exerciseLogs: {}, todayDate: todayStr, lastDailyPromptDate: todayStr, adjustmentLogs: [...data.adjustmentLogs, { date: localDateTimeString(), reason: t('今日状态更新（规则兜底）'), change: `${fallbackPlan.trainingType} / ${fallbackPlan.intensity} / ${fallbackPlan.duration}分钟` }] })
      setCoachReply(t('AI 暂时不可用，已先按今日状态生成保底计划：{e}', { e: error instanceof Error ? error.message : t('未知错误') }))
      setModal(null)
    } finally { setLoading(false) }
  }

  const todayStr = localDateString()
  const shouldRequireDailyCheckin = data.onboarded && new Date().getHours() >= 6 && data.lastDailyPromptDate !== todayStr
  if (shouldRequireDailyCheckin) return <main className="mx-auto flex min-h-dvh w-full max-w-[min(430px,100dvw)] flex-col bg-paper px-4 py-[max(1.25rem,env(safe-area-inset-top))] sm:px-5">
    <div className="mb-5">
      <p className="text-sm text-black/45">{formatLocalDate(new Date(), { month: 'long', day: 'numeric', weekday: 'short' })}</p>
      <h1 className="mt-1 text-[30px] font-normal tracking-tight">{t('今天状态怎么样？')}</h1>
      <p className="mt-1 text-sm text-black/50">{t('点几下就好，AI 会据此安排今天的训练。')}</p>
    </div>
    <CheckinPanel data={data} loading={loading} submitLabel={t('保存并进入今日计划')} onSave={saveCheckinAndGenerate} />
  </main>

  const talkToCoach = async () => {
    if (!message.trim()) return
    setLoading(true)
    try {
      const result = await processCoachMessage(data.profile, { foods: data.foods, weights: data.weightHistory }, data.checkin, message, ai)
      const newFoods: FoodLog[] = result.foods.map(food => ({ ...food, id: crypto.randomUUID(), loggedDate: localDateString() }))
      const patch: Partial<AppData> = {}
      if (newFoods.length) patch.foods = [...data.foods, ...newFoods]
      if (result.plan) {
        patch.plan = result.plan
        patch.adjustmentLogs = [...data.adjustmentLogs, { date: localDateTimeString(), reason: message, change: `${result.plan.trainingType} / ${result.plan.intensity}` }]
      }
      if (Object.keys(patch).length) update(patch)
      const foodSummary = newFoods.length ? `\n${t('已加入 {n} 条饮食记录：', { n: newFoods.length })}${newFoods.map(food => `${food.name} ${food.calories} kcal`).join(t('；'))}` : ''
      const reply = `${result.reply}${foodSummary}`
      if (cloudUser) {
        newFoods.forEach(food => saveNutritionLog(cloudUser.id, food).catch(() => {}))
        saveCoachMessage(cloudUser.id, 'user', message).catch(() => {})
        saveCoachMessage(cloudUser.id, 'assistant', reply).catch(() => {})
      }
      setCoachReply(reply)
      setMessage('')
    } catch (error) {
      setCoachReply(error instanceof Error ? error.message : t('AI 分析失败，请重试'))
    } finally { setLoading(false) }
  }

  const openCalendar = (date?: string) => { setCalendarDate(date); setModal('calendar') }
  const openFood = (meal?: string, fromCalendar = false) => { setSelectedFood(null); setFoodMeal(meal); setBackToCalendar(fromCalendar); setModal('food') }
  const closeFood = () => { setSelectedFood(null); setModal(backToCalendar ? 'calendar' : null); setBackToCalendar(false) }

  const renderPage = () => {
    if (tab === 'home') return <Home data={data} onTab={setTab} onCheckin={() => setModal('checkin')} onSettings={() => setModal('settings')} onCalendar={openCalendar} />
    if (tab === 'workout') return <Workout data={data} onComplete={id => update({ completedExercises: data.completedExercises.includes(id) ? data.completedExercises.filter(x => x !== id) : [...data.completedExercises, id] })} onSession={action => setData(current => ({ ...current, ...sessionPatch(current, action) }))} onCompleteCardio={() => update({ completedCardio: !data.completedCardio })} onLiveFeedback={async message => {
      const result = await analyzeLiveWorkoutFeedback(data.profile, data.plan, message, ai)
      if (result.exerciseId && (result.weight || result.sets || result.reps)) {
        const exercises = data.plan.exercises.map(exercise => exercise.id === result.exerciseId ? { ...exercise, weight: result.weight || exercise.weight, sets: result.sets || exercise.sets, reps: result.reps || exercise.reps } : exercise)
        update({ plan: { ...data.plan, exercises }, adjustmentLogs: [...data.adjustmentLogs, { date: localDateTimeString(), reason: message, change: result.reply }] })
      }
      return result.reply
    }} onFinish={() => setModal(data.workoutFinishedAt ? 'workoutDone' : 'finishWorkout')} onLowerWeight={exercise => {
      const current = Number.parseFloat(exercise.weight) || 0
      const unit = /lb/i.test(exercise.weight) ? 'lb' : /kg/i.test(exercise.weight) ? 'kg' : weightUnitOf(data.profile)
      const next = Math.max(0, current - loadStep(unit, /哑铃|dumbbell/i.test(exercise.equipment)))
      const exercises = data.plan.exercises.map(item => item.id === exercise.id ? { ...item, weight: `${next} ${unit}` } : item)
      update({ plan: { ...data.plan, exercises }, adjustmentLogs: [...data.adjustmentLogs, { date: localDateTimeString(), reason: t('{name} 当前重量无法完成', { name: tv(exercise.name) }), change: t('建议重量从 {a} 降到 {b}', { a: exercise.weight, b: `${next} ${unit}` }) }] })
    }} onReplace={exercise => { setSelected(exercise); setModal('replace') }} onDetail={exercise => { setSelected(exercise); setModal('detail') }} onLogChange={(id, log) => setData(current => ({ ...current, exerciseLogs: { ...(current.exerciseLogs || {}), [id]: log } }))} />
    if (tab === 'nutrition') return <Nutrition data={data} onAdd={meal => openFood(meal)} onEdit={food => { setSelectedFood(food); setFoodMeal(undefined); setBackToCalendar(false); setModal('food') }} onDelete={id => update({ foods: data.foods.filter(f => f.id !== id) })} onWaterChange={waterMl => update({ checkin: { ...data.checkin, waterMl } })} onNutritionPlan={async () => { setNutritionPlan(null); setModal('nutritionPlan'); setLoading(true); const today = localDateString(); const result = await generatePersonalizedNutritionPlan(data.profile, data.checkin, data.plan, data.foods.filter(food => (food.loggedDate || today) === today), ai); setNutritionPlan(result); setLoading(false) }} />
    if (tab === 'progress') return <Progress data={data} onReport={() => setModal('report')} onCalendar={() => openCalendar()} onBodyMetrics={() => setModal('body')} />
    return <Library data={data} onDetail={exercise => { setSelected(exercise); setModal('detail') }} onFavorite={id => update({ favoriteExercises: data.favoriteExercises.includes(id) ? data.favoriteExercises.filter(x => x !== id) : [...data.favoriteExercises, id] })} />
  }

  const importFile = async (file?: File) => {
    if (!file) return
    try { const parsed = JSON.parse(await file.text()); setData({ ...data, ...parsed }); alert(t('数据导入成功')) } catch { alert(t('JSON 文件无效')) }
  }

  return <div className="min-h-dvh overflow-x-hidden bg-[#e4e7ea]">
    <main key={lang} className="mx-auto min-h-dvh w-full max-w-[min(430px,100dvw)] bg-paper px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))] shadow-app sm:px-5"><Suspense fallback={<div className="grid min-h-[50dvh] place-items-center text-sm text-black/35">{t('加载中…')}</div>}>{renderPage()}</Suspense></main>
    {planBusy && <div className="pointer-events-none fixed inset-x-0 top-[max(.75rem,env(safe-area-inset-top))] z-40 flex justify-center"><span className="flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-xs text-white shadow-soft"><RefreshCw size={13} className="animate-spin" />{t('AI 正在按你的资料生成专属计划…')}</span></div>}
    <BottomNav tab={tab} onChange={setTab} onCoach={() => setModal('coach')} />

    {modal === 'checkin' && <CheckinModal data={data} loading={loading} onSave={saveCheckinAndGenerate} onClose={() => setModal(null)} />}
    {modal === 'food' && <PhotoFoodModal ai={ai} initialFood={selectedFood} defaultMeal={foodMeal} onSave={food => { update({ foods: selectedFood ? data.foods.map(item => item.id === food.id ? food : item) : [...data.foods, food] }); if (cloudUser) saveNutritionLog(cloudUser.id, food).catch(() => {}); closeFood() }} onClose={closeFood} />}
    {modal === 'body' && <BodyMetricsModal data={data} onClose={() => setModal(null)} onSave={(weight, waist) => { const today = localDateString(); const i = data.weightHistory.findIndex(w => w.date === today); const entry = { date: today, weight, waist }; update({ profile: { ...data.profile, weightKg: weight }, weightHistory: i >= 0 ? data.weightHistory.map((w, idx) => idx === i ? entry : w) : [...data.weightHistory, entry] }); if (cloudUser) saveBodyMetricsEntry(cloudUser.id, today, weight, waist || undefined).catch(() => {}); setModal(null) }} />}
    {modal === 'coach' && <Modal title={t('AI 教练')} onClose={() => setModal(null)}>
      <div className="mb-4 rounded-2xl bg-cobalt p-4 text-white"><div className="flex items-center gap-2 text-sm font-medium"><Bot size={18} /> {t('当前读取范围')}</div><p className="mt-2 text-xs leading-5 text-white/65">{t('个人档案、今日状态、近期饮食、体重趋势、器械和疼痛记录。')}</p></div>
      <textarea className={`${fieldClass} min-h-32 py-3`} value={message} onChange={e => setMessage(e.target.value)} placeholder={t('例如：早上吃了两个鸡蛋和一杯牛奶，中午吃了烤牛肉拌饭。')} />
      <div className="mt-3 flex flex-wrap gap-2">{[t('记录今天吃的东西'),t('今天特别累'),t('只有 20 分钟'),t('膝盖不舒服')].map(v => <button key={v} onClick={() => setMessage(v)} className="rounded-full bg-white px-3 py-2 text-xs font-medium">{v}</button>)}</div>
      {coachReply && <Card className="mt-4 !bg-mist"><strong className="text-sm">{t('教练判断')}</strong><p className="mt-2 text-sm leading-6 text-black/60">{coachReply}</p></Card>}
      <button disabled={loading || !message} onClick={talkToCoach} className={`${primaryButton} mt-4 flex w-full items-center justify-center gap-2`}>{loading ? <RefreshCw size={18} className="animate-spin" /> : <Bot size={18} />} {loading ? t('正在分析') : t('发送给教练')}</button>
    </Modal>}
    {modal === 'settings' && <Modal title={t('设置')} onClose={() => setModal(null)}>
      <div className="mb-5 flex items-center gap-4 rounded-[24px] bg-white p-4 shadow-soft">
        <button onClick={() => avatarRef.current?.click()} aria-label={t('更换头像')} className="relative shrink-0"><Avatar name={data.profile.name} src={data.profile.avatar} size={64} /><span className="absolute -bottom-0.5 -right-0.5 grid h-6 w-6 place-items-center rounded-full bg-ink text-white ring-2 ring-white"><Camera size={12} /></span></button>
        <span className="min-w-0 flex-1"><strong className="block truncate font-medium">{data.profile.name}</strong><small className="block text-black/45">{tv(data.profile.goalType)} · {data.profile.goalWeeks} {t('周')}</small>
          <span className="mt-2 flex gap-2"><button onClick={() => avatarRef.current?.click()} className="min-h-8 rounded-full bg-paper px-3 text-xs">{t('更换头像')}</button>{data.profile.avatar && <button onClick={() => { const profile = { ...data.profile, avatar: undefined }; update({ profile }); if (cloudUser) saveProfile(cloudUser.id, profile).catch(() => {}) }} className="min-h-8 rounded-full px-3 text-xs text-black/45">{t('移除')}</button>}</span>
        </span>
        <input ref={avatarRef} type="file" accept="image/*" className="hidden" onChange={async event => { const file = event.target.files?.[0]; event.target.value = ''; if (!file) return; try { const avatar = await squareImage(file); const profile = { ...data.profile, avatar }; update({ profile }); if (cloudUser) saveProfile(cloudUser.id, profile).catch(() => {}) } catch { alert(t('图片读取失败，请换一张试试')) } }} />
      </div>
      <label className="block text-sm font-medium">{t('姓名')}<input className={fieldClass} value={data.profile.name} onChange={e => update({ profile: { ...data.profile, name: e.target.value } })} /></label>
      <SettingsBody data={data} onChange={(profile, weightChanged) => {
        const today = localDateString()
        const i = data.weightHistory.findIndex(w => w.date === today)
        update(weightChanged ? { profile, weightHistory: i >= 0 ? data.weightHistory.map((w, idx) => idx === i ? { ...w, weight: profile.weightKg } : w) : [...data.weightHistory, { date: today, weight: profile.weightKg, waist: 0 }] } : { profile })
        if (cloudUser) { saveProfile(cloudUser.id, profile).catch(() => {}); if (weightChanged) saveBodyMetricsEntry(cloudUser.id, today, profile.weightKg).catch(() => {}) }
      }} />
      {!publicUserMode && <><h3 className="mb-3 mt-6 font-medium">{t('AI 接入')}</h3>
      <Segmented options={['None','DeepSeek','OpenAI','Qwen'] as AISettings['provider'][]} value={ai.provider} onChange={provider => setAi({ ...ai, provider, model: provider === 'OpenAI' ? 'gpt-4.1-mini' : provider === 'Qwen' ? 'qwen-vl-plus' : 'deepseek-chat' })} />
      <label className="mt-3 block text-sm font-medium">API Key<input type="password" className={fieldClass} value={ai.apiKey} onChange={e => setAi({ ...ai, apiKey: e.target.value })} placeholder={t('仅保存在当前设备')} /></label>
      <label className="mt-3 block text-sm font-medium">{t('模型名称')}<input className={fieldClass} value={ai.model} onChange={e => setAi({ ...ai, model: e.target.value })} /></label>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button disabled={loading || ai.provider === 'None' || !ai.apiKey || !ai.model} onClick={async () => {
          setLoading(true)
          setAiTestStatus('正在连接...')
          try {
            const result = await testAIConnection(ai)
            setAiTestStatus(result.ok ? t('连接成功：{m}', { m: result.message }) : t('接口有响应，但返回格式异常'))
          } catch (error) {
            setAiTestStatus(error instanceof Error ? error.message : t('连接失败'))
          } finally { setLoading(false) }
        }} className={`${secondaryButton} flex items-center justify-center gap-2 disabled:opacity-40`}><RefreshCw size={17} className={loading ? 'animate-spin' : ''} /> {t('测试连接')}</button>
        <button onClick={() => { localStorage.setItem('fit-ai-settings', JSON.stringify(ai)); setAiTestStatus('AI 设置已保存') }} className={`${primaryButton} flex items-center justify-center gap-2`}><Save size={17} /> {t('保存设置')}</button>
      </div>
      {aiTestStatus && <p className={`mt-2 rounded-xl p-3 text-xs ${aiTestStatus.startsWith(t('连接成功')) || aiTestStatus === t('AI 设置已保存') ? 'bg-green-50 text-green-700' : aiTestStatus === t('正在连接...') ? 'bg-mist text-mist-ink' : 'bg-red-50 text-red-700'}`}>{tv(aiTestStatus)}</p>}
      </>}
      <h3 className="mb-3 mt-6 font-medium">{t('语言')}</h3>
      <Segmented options={['中文', 'English']} value={lang === 'en' ? 'English' : '中文'} onChange={value => setLang(value === 'English' ? 'en' : 'zh')} />
      <p className="mt-2 text-xs leading-5 text-black/45">{t('切换后界面和 AI 助手的回复都会使用该语言；已保存的历史记录保持原文。')}</p>
      <h3 className="mb-3 mt-6 font-medium">{t('数据与账号')}</h3>
      <div className="rounded-2xl bg-white px-4">
        <div className="flex min-h-14 w-full items-center gap-3 border-b border-black/6 text-sm font-medium"><Cloud size={18} />{cloudUser ? `${tv(syncStatus)} · ${cloudUser.email || ''}` : supabaseEnabled ? t('Supabase 已配置，登录后同步') : t('当前为本地演示模式')}</div>
        {cloudUser && <button onClick={async () => { await signOut(); cloudReady.current = false; localReady.current = false; setCloudUser(null); setData(loadData('')); setModal(null) }} className="flex min-h-14 w-full items-center gap-3 border-b border-black/6 text-sm font-medium"><LogOut size={18} />{t('退出账号')}</button>}
        <button onClick={() => exportData(data)} className="flex min-h-14 w-full items-center gap-3 border-b border-black/6 text-sm font-medium"><Download size={18} />{t('导出 JSON')}</button>
        <button onClick={() => importRef.current?.click()} className="flex min-h-14 w-full items-center gap-3 text-sm font-medium"><Upload size={18} />{t('导入 JSON')}</button>
        <input ref={importRef} type="file" accept=".json,application/json" className="hidden" onChange={e => importFile(e.target.files?.[0])} />
      </div>
      {!supabaseEnabled && <button onClick={() => { logoutLocalUser(); setLocalUsername(''); setModal(null) }} className={`${secondaryButton} mt-3 flex w-full items-center justify-center gap-2`}><LogOut size={17} /> {t('退出本地账号')}</button>}
      <button disabled={loading} onClick={async () => { setLoading(true); try { const targets = await generatePersonalTargets(data.profile, ai); const profile = { ...data.profile, calorieTarget: targets.calories, proteinTarget: targets.protein, carbsTarget: targets.carbs, fatTarget: targets.fat, waterTarget: targets.water, targetNote: targets.note }; update({ profile, plan: { ...data.plan, calorieTarget: targets.calories, proteinTarget: targets.protein, waterTarget: targets.water } }); if (cloudUser) saveProfile(cloudUser.id, profile).catch(() => {}); alert(`${t('目标与计划已重新计算')}\n${targets.calories} kcal · ${t('蛋白质')} ${targets.protein}g\n${targets.note}`) } finally { setLoading(false) } }} className={`${secondaryButton} mt-4 flex w-full items-center justify-center gap-2`}><RefreshCw size={17} className={loading ? 'animate-spin' : ''} /> {t('按最新资料重新计算目标')}</button>
    </Modal>}
    {modal === 'detail' && selected && <Modal title={tv(selected.name)} onClose={() => setModal(null)}>
      <ExerciseMedia exercise={selected} />
      <div className="flex flex-wrap gap-2 text-xs font-medium"><span className="rounded-full bg-ember px-3 py-1.5 text-white">{tv(selected.muscle)}</span><span className="rounded-full bg-white px-3 py-1.5">{tv(selected.equipment)}</span>{selected.risk && <span className="rounded-full bg-white px-3 py-1.5">{t('风险')} {tv(selected.risk)}</span>}{selected.difficulty && <span className="rounded-full bg-white px-3 py-1.5">{tv(selected.difficulty)}</span>}</div>
      {selected.cues && <p className="mt-4 rounded-2xl bg-mist p-4 text-sm leading-6 text-mist-ink">{tv(selected.cues)}</p>}
      <h3 className="mb-3 mt-5 font-medium">{t('动作步骤')}</h3><ol className="space-y-3">{selected.steps.map((step, i) => <li key={i} className="flex gap-3 text-sm leading-6"><span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ink text-xs text-white">{i + 1}</span>{tv(step)}</li>)}</ol>
      {selected.mistakes.length > 0 && <><h3 className="mb-2 mt-5 font-medium">{t('常见错误')}</h3><div className="space-y-2">{selected.mistakes.map(m => <p key={m} className="text-sm text-black/60">· {tv(m)}</p>)}</div></>}
      {selected.alternatives.length > 0 && <><h3 className="mb-2 mt-5 font-medium">{t('替代动作')}</h3><p className="text-sm leading-6 text-black/60">{selected.alternatives.map(tv).join(t('、'))}</p></>}
      {selected.id.startsWith('db-') && <p className="mt-6 text-[11px] leading-5 text-black/35">{t('动作文字资料来自开源数据集 exercises-dataset（MIT 许可）。')}</p>}
    </Modal>}
    {modal === 'replace' && selected && <Modal title={t('替换动作')} onClose={() => setModal(null)}><p className="mb-4 text-sm text-black/50">{t('替换 {name}，优先同肌群、低风险和已有器械。', { name: tv(selected.name) })}</p>{selected.alternatives.map((name,i) => <button key={name} onClick={() => { const replacement = { ...selected, id: `${selected.id}-alt-${i}`, name, risk: '低' }; update({ plan: { ...data.plan, exercises: data.plan.exercises.map(e => e.id === selected.id ? replacement : e) } }); setModal(null) }} className="mb-2 flex min-h-14 w-full items-center justify-between rounded-2xl bg-white px-4 text-left text-sm font-medium"><span>{tv(name)}</span><small className="text-black/35">{i === 0 ? t('首选') : t('可用')}</small></button>)}</Modal>}
    {modal === 'report' && <ReportModal data={data} cloudUserId={cloudUser?.id} onClose={() => setModal(null)} />}
    {modal === 'nutritionPlan' && <Modal title={t('今日饮食计划')} onClose={() => setModal(null)}>{loading || !nutritionPlan ? <div className="grid min-h-48 place-items-center text-center text-sm text-black/45"><div><RefreshCw className="mx-auto mb-3 animate-spin" />{t('AI 正在结合你的目标生成')}</div></div> : <div><Card className="!bg-ink text-white"><small className="font-medium text-lime">{t('目标身材')}</small><h3 className="mt-2 text-lg font-medium">{data.profile.desiredResult}</h3><p className="mt-2 text-sm leading-6 text-white/65">{nutritionPlan.summary}</p></Card><div className="mt-4 space-y-2">{nutritionPlan.meals.map(meal => <Card key={tv(meal.meal)}><div className="flex items-center justify-between gap-3"><strong>{tv(meal.meal)}</strong><span className="text-right text-xs font-medium text-cobalt">{meal.targetCalories} kcal · {meal.targetProtein}{t('g 蛋白')}</span></div><p className="mt-2 text-sm leading-6 text-black/55">{meal.suggestion}</p></Card>)}</div><Card className="mt-4 !bg-mist"><strong className="text-sm text-cobalt">{t('今日注意')}</strong>{nutritionPlan.tips.map(tip => <p key={tv(tip)} className="mt-2 text-sm text-black/60">· {tv(tip)}</p>)}</Card></div>}</Modal>}
    {modal === 'calendar' && <Schedule data={data} initialDate={calendarDate} loading={loading} onClose={() => setModal(null)} onAddMeal={meal => openFood(meal, true)} onOpenWorkout={() => { setModal(null); setTab('workout') }} onCheckin={() => setModal('checkin')} onWater={() => update({ checkin: { ...data.checkin, waterMl: data.checkin.waterMl + 250 } })} onRegenerate={async () => { setLoading(true); try { const weeklySchedule = await generateSevenDaySchedule(data.profile, data.checkin, { foodCount: data.foods.length, latestWeight: data.weightHistory[data.weightHistory.length - 1] }, ai); update({ weeklySchedule }) } catch (error) { setCoachReply(error instanceof Error ? error.message : t('AI 日历生成失败')) } finally { setLoading(false) } }} />}
    {modal === 'finishWorkout' && <FinishWorkout data={data} onClose={() => setModal(null)} onSave={(status, feedback) => {
      // save right away; the AI review runs afterwards and only adds a note
      const finishedAt = localDateTimeString()
      const todayStr = localDateString()
      const endedAt = data.workoutStartedAt ? data.workoutStartedAt + (status.durationMs || 0) : undefined
      // ending mid-set counts that set as done, so it isn't lost from the log
      const closed = data.workoutPhase?.kind === 'set' ? sessionPatch(data, { type: 'finishSet' }, endedAt) : {}
      const done = { ...data, ...closed }
      const learned = progressFromToday(done, weightUnitOf(data.profile), todayStr)
      update({ exerciseLogs: done.exerciseLogs, completedExercises: done.completedExercises, workoutFinishedAt: finishedAt, workoutFeedback: feedback, workoutStatus: status, workoutEndedAt: endedAt, workoutPhase: undefined, loadMemory: { ...(data.loadMemory || {}), ...learned }, weeklySchedule: data.weeklySchedule.map(day => day.date === todayStr ? { ...day, status: 'completed' as const } : day) })
      if (cloudUser) saveWorkoutSession(cloudUser.id, { sessionDate: todayStr, status: 'completed', plan: data.plan, completedExercises: done.completedExercises, completedCardio: data.completedCardio, feedback }).catch(() => {})
      setCoachReply('')
      setModal('workoutDone')
      setLoading(true)
      generateWorkoutAdjustment(data.profile, { plan: data.plan, completedExercises: done.completedExercises, loggedSets: done.exerciseLogs || {} }, feedback || t('没有填写感受'), ai)
        .then(raw => {
          const result = raw as { reply?: string; volumeChangePercent?: number; reason?: string }
          const volumeChange = Number(result.volumeChangePercent) || 0
          setData(current => ({ ...current, plan: { ...current.plan, volumeChange }, adjustmentLogs: [...current.adjustmentLogs, { date: localDateTimeString(), reason: result.reason || feedback || t('训练完成'), change: result.reply || t('下次训练量调整 {n}%', { n: volumeChange }) }] }))
          setCoachReply(result.reply || '')
        })
        .catch(() => setCoachReply(''))
        .finally(() => setLoading(false))
    }} />}
    {modal === 'workoutDone' && <WorkoutDone data={data} coachNote={coachReply} loading={loading} onClose={() => setModal(null)} onCalendar={() => openCalendar(localDateString())} onHome={() => { setModal(null); setTab('home') }} onReopen={() => { update({ workoutFinishedAt: undefined, workoutEndedAt: undefined, workoutStatus: undefined, ...(data.workoutStartedAt && data.workoutEndedAt ? { workoutStartedAt: data.workoutStartedAt + Date.now() - data.workoutEndedAt } : {}) }); setModal(null) }} />}
  </div>
}

function CheckinModal({ data, loading, onSave, onClose }: { data: AppData; loading: boolean; onSave: (checkin: AppData['checkin']) => void; onClose: () => void }) {
  return <Modal title={t('今日状态')} onClose={onClose}><CheckinPanel data={data} loading={loading} onSave={onSave} /></Modal>
}

const fatigueLabels = ['很轻松', '还不错', '一般', '有点累', '很累']
const motivationOptions = ['不想练', '一般', '可以练', '想上强度']
const stressLabels = ['很低', '低', '中', '高', '很高']
const sleepLabel = (hours: number) => hours < 6 ? '偏少' : hours < 7 ? '略少' : hours <= 9 ? '充足' : '很多'
// slider colours: calm for good news, ember for warning signs
const good = '#141414'
const warn = '#f15a22'
const bodyParts = ['肩', '胸', '背', '腰', '手臂', '臀', '大腿', '膝盖', '小腿']

/** Quick daily check-in: 4 sliders for the essentials, everything else folded under "更多". */
function CheckinPanel({ data, loading, submitLabel = t('保存并生成今日计划'), onSave }: { data: AppData; loading: boolean; submitLabel?: string; onSave: (checkin: AppData['checkin']) => void }) {
  // sleep starts at 7 h so the common case is one glance, not a required tap
  const [form, setForm] = useState(data.checkin.sleepHours ? data.checkin : { ...data.checkin, sleepHours: 7 })
  const [more, setMore] = useState(Boolean(data.checkin.soreness || data.checkin.pain || data.checkin.note || data.checkin.ateOut || data.checkin.drankAlcohol || data.checkin.wantsCardio))
  const set = (patch: Partial<AppData['checkin']>) => setForm(current => ({ ...current, ...patch }))
  const toggleSore = (part: string) => {
    const parts = form.soreness.split(/[、,，\s]+/).filter(Boolean)
    set({ soreness: (parts.includes(part) ? parts.filter(p => p !== part) : [...parts, part]).join('、') })
  }
  const soreParts = form.soreness.split(/[、,，\s]+/).filter(Boolean)
  const ready = form.sleepHours > 0
  const motivationIndex = Math.max(0, motivationOptions.indexOf(form.motivation))
  return <div className="pb-2">
    <div className="space-y-2.5">
      <SliderQuestion title={t('昨晚睡了多久')} min={3} max={12} step={0.5} value={form.sleepHours} onChange={sleepHours => set({ sleepHours })}
        display={t('{n} 小时', { n: form.sleepHours })} note={t(sleepLabel(form.sleepHours))} tone={form.sleepHours < 6 ? warn : good} />
      <SliderQuestion title={t('现在身体感觉')} min={1} max={5} step={1} value={form.fatigue} onChange={fatigue => set({ fatigue })}
        display={t(fatigueLabels[form.fatigue - 1] || '一般')} ends={[t('很轻松'), t('很累')]} tone={form.fatigue >= 4 ? warn : good} />
      <SliderQuestion title={t('今天能练多久')} min={0} max={120} step={10} value={form.availableMinutes}
        onChange={minutes => set({ availableMinutes: minutes, motivation: minutes === 0 ? '不想练' : form.motivation === '不想练' ? '一般' : form.motivation })}
        display={form.availableMinutes ? t('{n} 分钟', { n: form.availableMinutes }) : t('今天休息')} ends={[t('休息'), t('2 小时')]} tone={good} />
      {form.availableMinutes > 0 && <SliderQuestion title={t('训练意愿')} min={0} max={3} step={1} value={motivationIndex} onChange={index => set({ motivation: motivationOptions[index] })}
        display={t(motivationOptions[motivationIndex])} ends={[t('不想练'), t('想上强度')]} tone={motivationIndex === 0 ? warn : good} />}
    </div>

    <button onClick={() => setMore(value => !value)} className="mt-2 flex min-h-12 w-full items-center justify-between rounded-2xl bg-white px-4 text-sm shadow-soft"><span>{t('更多情况')} <small className="text-black/40">{t('压力、酸痛、外食、有氧（可选）')}</small></span><span className={`text-black/40 transition ${more ? 'rotate-180' : ''}`}>⌄</span></button>
    {more && <div className="mt-3 space-y-5 rounded-[22px] bg-white p-4 shadow-soft">
      <SliderQuestion flat title={t('压力')} min={1} max={5} step={1} value={Math.min(5, Math.max(1, form.stress))} onChange={stress => set({ stress })}
        display={t(stressLabels[Math.min(5, Math.max(1, form.stress)) - 1])} ends={[t('很低'), t('很高')]} tone={form.stress >= 4 ? warn : good} />
      <div><p className="mb-2 text-sm">{t('酸痛部位')} <small className="text-black/40">{t('可多选')}</small></p><div className="flex flex-wrap gap-1.5">{bodyParts.map(part => <button key={part} onClick={() => toggleSore(part)} className={`min-h-9 rounded-full px-3.5 text-xs ${soreParts.includes(part) ? 'bg-ink text-white' : 'bg-paper'}`}>{tv(part)}</button>)}</div></div>
      <label className="block text-sm">{t('疼痛或不适')}<input className={fieldClass} value={form.pain} onChange={e => set({ pain: e.target.value })} placeholder={t('明显疼痛请写清楚部位，没有就留空')} /></label>
      <div className="flex flex-wrap gap-1.5">{([['ateOut', '今天外食'], ['drankAlcohol', '今天饮酒'], ['wantsCardio', '想做有氧']] as const).map(([key, label]) => <button key={key} onClick={() => set({ [key]: !form[key] })} className={`min-h-10 rounded-full px-4 text-xs ${form[key] ? 'bg-ink text-white' : 'bg-paper'}`}>{form[key] ? '✓ ' : ''}{tv(label)}</button>)}</div>
      {form.wantsCardio && <div className="flex flex-wrap gap-1.5">{['跑步机坡度走', '户外跑步', '健身单车', '椭圆机', '划船机', '跳绳'].map(type => <button key={type} onClick={() => set({ cardioType: type })} className={`min-h-9 rounded-full px-3.5 text-xs ${form.cardioType === type ? 'bg-ember text-white' : 'bg-paper'}`}>{tv(type)}</button>)}</div>}
      <label className="block text-sm">{t('备注')}<input className={fieldClass} value={form.note} onChange={e => set({ note: e.target.value })} placeholder={t('例如：下班较晚，腿有点沉')} /></label>
    </div>}

    <div className="sticky bottom-0 -mx-1 mt-4 bg-gradient-to-t from-paper via-paper to-transparent px-1 pb-1 pt-4">
      <button disabled={loading || !ready} onClick={() => onSave(form)} className={`${primaryButton} flex w-full items-center justify-center gap-2`}>{loading && <RefreshCw size={17} className="animate-spin" />}{loading ? t('AI 正在生成计划') : ready ? (submitLabel || t('保存并生成今日计划')) : t('先选择睡眠时长')}</button>
    </div>
  </div>
}

/** One check-in question as a slider: the answer is shown big and updates as you drag. */
function SliderQuestion({ title, min, max, step, value, onChange, display, note, ends, tone, flat = false }: { title: string; min: number; max: number; step: number; value: number; onChange: (value: number) => void; display: string; note?: string; ends?: [string, string]; tone: string; flat?: boolean }) {
  const fill = `${(value - min) / Math.max(1e-9, max - min) * 100}%`
  return <section className={flat ? '' : 'rounded-[22px] bg-white px-4 pb-2.5 pt-3.5 shadow-soft'}>
    <div className="flex items-baseline justify-between gap-3">
      <h3 className="text-sm text-black/60">{title}</h3>
      <span className="tabular text-right text-lg font-medium transition-colors" style={{ color: tone }} aria-live="polite">{display}{note && <small className="ml-1.5 text-xs font-normal text-black/40">{note}</small>}</span>
    </div>
    <input type="range" min={min} max={max} step={step} value={value} onChange={event => onChange(Number(event.target.value))} aria-label={title} aria-valuetext={display}
      className="effort-range mt-1 w-full" style={{ ['--fill' as string]: fill, ['--tone' as string]: tone }} />
    {ends && <div className="-mt-1 flex justify-between text-[10px] text-black/35"><span>{ends[0]}</span><span>{ends[1]}</span></div>}
  </section>
}

function resizeFoodImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('图片读取失败'))
    reader.onload = () => {
      const img = new window.Image()
      img.onerror = () => reject(new Error('图片加载失败'))
      img.onload = () => {
        const maxSize = 1280
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(img.width * scale))
        canvas.height = Math.max(1, Math.round(img.height * scale))
        canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/jpeg', 0.82))
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}

function PhotoFoodModal({ ai, initialFood, defaultMeal, onSave, onClose }: { ai: AISettings; initialFood: FoodLog | null; defaultMeal?: string; onSave: (food: FoodLog) => void; onClose: () => void }) {
  const [food, setFood] = useState({ name: initialFood?.name || '', meal: initialFood?.meal || defaultMeal || mealForHour(), amount: initialFood?.amount || '1 份', calories: initialFood ? String(initialFood.calories) : '', protein: initialFood ? String(initialFood.protein) : '', carbs: initialFood ? String(initialFood.carbs) : '', fat: initialFood ? String(initialFood.fat) : '', ateOut: initialFood?.ateOut || false, estimated: initialFood?.estimated || false, sourceNote: initialFood?.sourceNote || '' })
  const [finding, setFinding] = useState(false)
  const [photoFinding, setPhotoFinding] = useState(false)
  const [photoPreview, setPhotoPreview] = useState('')
  const [status, setStatus] = useState('')
  const imageInputRef = useRef<HTMLInputElement>(null)
  const isBusy = finding || photoFinding
  const applyFoodResult = (result: Omit<FoodLog, 'id'>) => {
    setFood(current => ({ ...current, name: result.name, meal: result.meal, amount: result.amount, calories: String(result.calories), protein: String(result.protein), carbs: String(result.carbs), fat: String(result.fat), ateOut: result.ateOut, estimated: true, sourceNote: result.sourceNote || '' }))
    setStatus(result.sourceNote || t('AI 已完成估算，请确认份量和营养数值后保存'))
  }
  const findWithAI = async () => {
    if (!food.name.trim()) { setStatus('请先输入餐品名称和份量'); return }
    setFinding(true); setStatus('AI 正在估算营养...')
    try {
      applyFoodResult(await estimateFoodNutrition(`${food.name}，${food.amount}`, food.meal, ai))
    } catch (error) { setStatus(error instanceof Error ? error.message : t('AI 查找失败')) } finally { setFinding(false) }
  }
  const scanPhoto = async (file?: File) => {
    if (!file) return
    if (!file.type.startsWith('image/')) { setStatus('请选择图片文件'); return }
    setPhotoFinding(true); setStatus('正在压缩图片并交给 AI 识别...')
    try {
      const image = await resizeFoodImage(file)
      setPhotoPreview(image)
      const note = [food.name, food.amount].filter(Boolean).join('，')
      applyFoodResult(await estimateFoodFromImage(image, food.meal, note, ai))
    } catch (error) { setStatus(error instanceof Error ? error.message : t('照片识别失败')) } finally {
      setPhotoFinding(false)
      if (imageInputRef.current) imageInputRef.current.value = ''
    }
  }
  const numeric = (value: string) => value.trim() === '' ? 0 : Math.max(0, Number(value) || 0)
  return <Modal title={initialFood ? t('编辑饮食记录') : t('添加食物')} onClose={onClose}><div className="space-y-4">
    <div><div className="mb-2 text-sm font-medium">{t('餐次')}</div><Segmented options={['早餐','午餐','晚餐','加餐']} value={food.meal} onChange={meal => setFood({ ...food, meal })} /></div>
    <input ref={imageInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={event => scanPhoto(event.target.files?.[0])} />
    <button disabled={isBusy} onClick={() => imageInputRef.current?.click()} className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-ink px-4 text-left text-white disabled:opacity-45">{photoFinding ? <RefreshCw size={20} className="animate-spin" /> : <Camera size={20} />}<span className="min-w-0 flex-1"><strong className="block text-sm">{t('拍照识别这餐')}</strong><small className="text-white/60">{t('适合自制混合餐，识别后仍可手动修正')}</small></span></button>
    {photoPreview && <div className="overflow-hidden rounded-2xl bg-white"><img src={photoPreview} alt={t('餐食预览')} className="max-h-48 w-full object-cover" /></div>}
    <label className="block text-sm font-medium">{t('食物或餐品名称')}<div className="mt-1 flex gap-2"><input autoFocus className={`${fieldClass} !mt-0 min-w-0 flex-1`} value={food.name} onChange={e => setFood({ ...food, name: e.target.value })} placeholder={t('例如：米饭、鸡蛋、青菜、牛肉')} /><button disabled={isBusy || !food.name.trim()} onClick={findWithAI} className="flex min-h-12 shrink-0 items-center gap-2 rounded-2xl bg-cobalt px-3 text-xs font-medium text-white disabled:opacity-40">{finding ? <RefreshCw size={16} className="animate-spin" /> : <Search size={16} />} {t('AI 查找')}</button></div></label>
    <label className="block text-sm font-medium">{t('份量')}<input className={fieldClass} value={food.amount} onChange={e => setFood({ ...food, amount: e.target.value })} placeholder={t('例如：1 碗，约 450g')} /></label>
    <div className="grid grid-cols-2 gap-3">{([['calories',t('热量 kcal')],['protein',t('蛋白质 g')],['carbs',t('碳水 g')],['fat',t('脂肪 g')]] as const).map(([key, label]) => <label key={key} className="text-sm font-medium">{label}<input inputMode="decimal" className={fieldClass} value={food[key]} onFocus={event => event.currentTarget.select()} onChange={event => setFood({ ...food, [key]: event.target.value.replace(/[^0-9.]/g, '') })} placeholder="0" /></label>)}</div>
    {status && <p className={`rounded-2xl p-3 text-xs leading-5 ${food.estimated ? 'bg-mist text-mist-ink' : 'bg-amber-50 text-amber-800'}`}>{tv(status)}</p>}
    <label className="flex items-center justify-between rounded-2xl bg-white p-4 text-sm font-medium">{t('外食')}<input type="checkbox" checked={food.ateOut} onChange={e => setFood({ ...food, ateOut: e.target.checked })} /></label>
    <button disabled={!food.name || isBusy} onClick={() => onSave({ id: initialFood?.id || crypto.randomUUID(), loggedDate: initialFood?.loggedDate || localDateString(), name: food.name, meal: food.meal, amount: food.amount, calories: numeric(food.calories), protein: numeric(food.protein), carbs: numeric(food.carbs), fat: numeric(food.fat), ateOut: food.ateOut, estimated: food.estimated, sourceNote: food.sourceNote })} className={`${primaryButton} flex w-full items-center justify-center gap-2`}>{photoFinding && <ImageIcon size={17} />}{t('保存记录')}</button>
  </div></Modal>
}

function ReportModal({ data, cloudUserId, onClose }: { data: AppData; cloudUserId?: string; onClose: () => void }) {
  const today = localDateString()
  const foods = data.foods.filter(food => (food.loggedDate || today) === today)
  const calories = foods.reduce((sum, food) => sum + food.calories, 0)
  const protein = foods.reduce((sum, food) => sum + food.protein, 0)
  const workoutRate = data.plan.exercises.length ? Math.round(data.completedExercises.length / data.plan.exercises.length * 100) : 0
  const nutritionScore = foods.length ? Math.min(50, Math.round(protein / Math.max(1, data.plan.proteinTarget) * 25) + Math.max(0, Math.round((1 - Math.abs(calories - data.plan.calorieTarget) / Math.max(1, data.plan.calorieTarget)) * 25))) : 0
  const score = Math.min(100, nutritionScore + Math.round(workoutRate * .35) + (data.checkin.sleepHours ? Math.min(15, Math.round(data.checkin.sleepHours / 8 * 15)) : 0))
  useEffect(() => {
    if (!cloudUserId) return
    const d = new Date(); const dow = d.getDay()
    const monday = new Date(d); monday.setDate(monday.getDate() - ((dow + 6) % 7))
    saveWeeklyReport(cloudUserId, localDateString(monday), { score, date: today, nutrition: { calories, protein }, workout: { completed: data.completedExercises.length, total: data.plan.exercises.length, rate: workoutRate } }).catch(() => {})
  }, [cloudUserId])
  return <Modal title={t('本周报告')} onClose={onClose}><div className="rounded-xl bg-ink p-5 text-white"><small className="text-white/45">{t('当前记录评分')}</small><strong className="mt-2 block text-4xl text-lime">{score}</strong><p className="mt-3 text-sm text-white/65">{t('未记录项目按 0 分计算')}</p></div><div className="mt-4 space-y-3"><Card><strong className="text-sm">{t('营养')}</strong><p className="mt-2 text-sm text-black/55">{t('今日 {c} kcal，蛋白质 {p}g。', { c: calories, p: protein })}{foods.length ? t('统计仅来自实际饮食记录。') : t('暂无饮食记录。')}</p></Card><Card><strong className="text-sm">{t('训练')}</strong><p className="mt-2 text-sm text-black/55">{t('已完成 {d}/{n} 个动作，完成率 {r}%。', { d: data.completedExercises.length, n: data.plan.exercises.length, r: workoutRate })}</p></Card><Card><strong className="text-sm">{t('身体数据')}</strong><p className="mt-2 text-sm text-black/55">{data.weightHistory.length ? t('已有 {n} 条体重/腰围记录。', { n: data.weightHistory.length }) : t('暂无体重和腰围趋势记录。')}</p></Card></div></Modal>
}

function mealForHour(hour = new Date().getHours()) {
  if (hour < 10) return '早餐'
  if (hour < 15) return '午餐'
  if (hour < 21) return '晚餐'
  return '加餐'
}

const waistCm = range(50, 160, 0.5)
const waistIn = range(20, 63, 0.5)

function BodyMetricsModal({ data, onSave, onClose }: { data: AppData; onSave: (weight: number, waist: number) => void; onClose: () => void }) {
  const today = localDateString()
  const existing = data.weightHistory.find(entry => entry.date === today)
  const lastWaist = [...data.weightHistory].reverse().find(entry => entry.waist > 0)?.waist
  const [weight, setWeight] = useState(existing?.weight || data.profile.weightKg || 60)
  const [waist, setWaist] = useState(existing?.waist || 0)
  const [open, setOpen] = useState<'weight' | 'waist' | null>('weight')
  const wUnit = weightUnitOf(data.profile)
  const lUnit = lengthUnitOf(data.profile)
  return <Modal title={t('记录身体数据')} onClose={onClose}><div className="space-y-4">
    <p className="text-sm leading-6 text-black/50">{t('保存为今天（')}{today}{t('）的记录，同一天重复保存会覆盖。')}</p>
    <div className="overflow-hidden rounded-[22px] bg-white shadow-soft">
      <PickerRow label={t('体重')} display={fmtWeight(weight, wUnit)} open={open === 'weight'} onToggle={() => setOpen(open === 'weight' ? null : 'weight')}><WeightWheel kg={weight} unit={wUnit} onChange={setWeight} /></PickerRow>
      <PickerRow label={t('腰围（可选）')} display={waist ? `${showLength(waist, lUnit)} ${lUnit}` : t('不记录')} open={open === 'waist'} onToggle={() => { if (!waist) setWaist(lastWaist || (data.profile.gender === '女' ? 72 : 82)); setOpen(open === 'waist' ? null : 'waist') }}>
        <WheelGroup><Wheel items={lUnit === 'in' ? waistIn : waistCm} value={showLength(waist || lastWaist || 80, lUnit)} onChange={value => setWaist(storeLength(value, lUnit))} className="w-28" ariaLabel={t('腰围')} /><span className="z-10 flex items-center pr-2 text-sm text-black/45">{lUnit}</span></WheelGroup>
        {waist > 0 && <button onClick={() => { setWaist(0); setOpen(null) }} className="mt-2 w-full text-center text-xs text-black/45">{t('不记录腰围')}</button>}
      </PickerRow>
    </div>
    <button onClick={() => onSave(weight, waist)} className={`${primaryButton} w-full`}>{t('保存')}</button>
  </div></Modal>
}

/** Settings: units plus body numbers on wheels (stored in kg / cm). */
function SettingsBody({ data, onChange }: { data: AppData; onChange: (profile: AppData['profile'], weightChanged: boolean) => void }) {
  const [open, setOpen] = useState<string | null>(null)
  const profile = data.profile
  const wUnit = weightUnitOf(profile)
  const hUnit = heightUnitOf(profile)
  const toggle = (key: string) => setOpen(current => current === key ? null : key)
  return <div className="mt-4 space-y-3">
    <div><div className="mb-2 text-sm font-medium">{t('常用单位')}</div><Segmented options={['公制 kg · cm', '英制 lb · ft']} value={wUnit === 'kg' ? '公制 kg · cm' : '英制 lb · ft'} onChange={value => { const metric = value.startsWith('公制'); onChange({ ...profile, weightUnit: metric ? 'kg' : 'lb', heightUnit: metric ? 'cm' : 'ftin' }, false) }} /></div>
    <div className="overflow-hidden rounded-[22px] bg-white shadow-soft">
      <PickerRow label={t('身高')} display={fmtHeight(profile.heightCm, hUnit)} open={open === 'height'} onToggle={() => toggle('height')}><HeightWheel cm={profile.heightCm} unit={hUnit} onChange={cm => onChange({ ...profile, heightCm: cm }, false)} /></PickerRow>
      <PickerRow label={t('当前体重')} display={fmtWeight(profile.weightKg, wUnit)} open={open === 'weight'} onToggle={() => toggle('weight')}><WeightWheel kg={profile.weightKg} unit={wUnit} onChange={kg => onChange({ ...profile, weightKg: kg }, true)} /></PickerRow>
      <PickerRow label={t('目标体重')} display={fmtWeight(profile.targetWeightKg, wUnit)} open={open === 'target'} onToggle={() => toggle('target')}><WeightWheel kg={profile.targetWeightKg} unit={wUnit} onChange={kg => onChange({ ...profile, targetWeightKg: kg }, false)} /></PickerRow>
    </div>
  </div>
}

/** Exercise demo: licensed GIF, or public-domain start/end photos shown alternately, or the drawn tile. */
function ExerciseMedia({ exercise }: { exercise: Exercise }) {
  const { image, gif, frames } = mediaFor(exercise)
  const [src, setSrc] = useState(gif || image)
  const [loaded, setLoaded] = useState(false)
  const [frame, setFrame] = useState(0)
  useEffect(() => {
    if (!frames || frames.length < 2) return
    const timer = window.setInterval(() => setFrame(current => (current + 1) % frames.length), 1100)
    return () => window.clearInterval(timer)
  }, [frames?.length]) // eslint-disable-line react-hooks/exhaustive-deps
  if (frames?.length && !gif) return <div className="mb-4 overflow-hidden rounded-[24px] bg-white">
    <div className="relative aspect-[3/2] w-full">
      {!loaded && <div className="absolute inset-0 grid place-items-center"><RefreshCw size={18} className="animate-spin text-black/25" /></div>}
      {frames.map((url, index) => <img key={url} src={url} alt={`${tv(exercise.name)} ${index + 1}`} onLoad={() => index === 0 && setLoaded(true)} className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${loaded && index === frame ? 'opacity-100' : 'opacity-0'}`} />)}
      <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-1.5">{frames.map((url, index) => <i key={url} className={`h-1.5 w-1.5 rounded-full ${index === frame ? 'bg-white' : 'bg-white/50'}`} />)}</div>
    </div>
    <p className="py-1.5 text-center text-[10px] text-black/35">{t('示范照片：{credit}', { credit: photoCredit })}</p>
  </div>
  if (!src) return <div className="mb-4 rounded-[24px] bg-white py-4"><ExerciseThumb name={exercise.name} muscle={exercise.muscle} equipment={exercise.equipment} size={120} className="mx-auto" /></div>
  return <div className="mb-4 overflow-hidden rounded-[24px] bg-white">
    <div className="relative mx-auto my-3 h-[180px] w-[180px]">
      {!loaded && <div className="absolute inset-0 grid place-items-center"><RefreshCw size={18} className="animate-spin text-black/25" /></div>}
      <img src={src} alt={tv(exercise.name)} onLoad={() => setLoaded(true)} onError={() => { if (src === gif && image) setSrc(image); else setSrc(undefined) }} className={`h-full w-full object-contain transition-opacity ${loaded ? 'opacity-100' : 'opacity-0'}`} />
    </div>
    <p className="pb-2 text-center text-[10px] text-black/35">{mediaAttribution}</p>
  </div>
}
