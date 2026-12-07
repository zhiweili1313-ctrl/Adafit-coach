import { getLang, t, tv } from '../i18n'
import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Dumbbell, Moon, RefreshCw, Sparkles, UserRound } from 'lucide-react'
import type { Profile } from '../types'
import type { PersonalTargets } from '../services/aiCoachService'
import { fieldClass, primaryButton, Segmented } from './ui'
import LangToggle from './LangToggle'
import { PickerRow, Wheel, WheelGroup, range } from './Wheel'
import { HeightWheel, TimeWheel, WeightWheel } from './BodyWheels'
import { fmtHeight, fmtWeight, heightUnitOf, typicalBody, weightUnitOf } from '../services/units'

const ageItems = range(14, 90, 1)
const stepItems = range(1000, 25000, 500)
const weekItems = range(4, 24, 2)
const dayItems = range(1, 7, 1)
const durationItems = range(20, 120, 10)
const sexes = ['男', '女', '其他'] as const

/** Plain-language descriptions instead of asking people to rate themselves. */
const levels = [
  { value: '新手', title: '刚开始', note: '几乎没练过，或停了半年以上' },
  { value: '练过一点', title: '练过一些', note: '断断续续练过，没坚持超过半年' },
  { value: '中级', title: '规律在练', note: '每周 2–3 次，已坚持半年以上' },
  { value: '高级', title: '练了好几年', note: '2 年以上，熟悉深蹲、卧推、硬拉' }
]
const lifestyles = [
  { steps: 3000, title: '基本坐着', note: '办公室、学习，走动很少' },
  { steps: 6000, title: '偶尔走动', note: '通勤加日常走路' },
  { steps: 9000, title: '经常走动', note: '站着工作、常跑腿' },
  { steps: 12000, title: '体力活多', note: '搬运、送货、工地等' }
]
const stressLabels = ['很轻松', '偶尔有压力', '一般', '经常加班或赶工', '压力很大，常失眠']
const injuryParts = ['肩', '手腕', '肘', '腰', '膝盖', '脚踝', '颈椎']
const bodyGoals = ['清晰的肌肉线条', '肩背更宽', '腰腹更紧致', '臀腿更有力', '整体更匀称', '体能更好']

/** Big tappable option with a one-line description (used for experience and daily activity). */
function OptionCard({ title, note, active, onClick }: { title: string; note: string; active: boolean; onClick: () => void }) {
  return <button onClick={onClick} className={`flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition active:scale-[.99] ${active ? 'border-ink bg-ink text-white' : 'border-black/10 bg-white'}`}>
    <span className="min-w-0 flex-1"><strong className="block text-sm font-medium">{t(title)}</strong><small className={`block text-xs ${active ? 'text-white/65' : 'text-black/45'}`}>{t(note)}</small></span>
    <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border ${active ? 'border-white bg-white text-ink' : 'border-black/20'}`}>{active && <Check size={13} strokeWidth={3} />}</span>
  </button>
}

/** Body fields start from typical values for the chosen gender until the user changes them. */
function initialForm(profile: Profile): Profile {
  const english = getLang() === 'en'
  const body = typicalBody(profile.gender)
  return {
    ...profile,
    ...body,
    targetWeightKg: body.weightKg,
    desiredResult: '',
    // no pre-picked answers: a default here is what made every plan look alike
    trainingLevel: '',
    dailySteps: 0,
    weightUnit: profile.weightUnit ?? (english ? 'lb' : 'kg'),
    heightUnit: profile.heightUnit ?? (english ? 'ftin' : 'cm')
  }
}

export default function Onboarding({ profile, onComplete, onTargets }: { profile: Profile; onComplete: (profile: Profile) => Promise<void>; onTargets: (profile: Profile) => Promise<PersonalTargets> }) {
  const [step, setStep] = useState(1)
  const [form, setForm] = useState(() => initialForm(profile))
  const [touched, setTouched] = useState<string[]>([])
  const [open, setOpen] = useState<string | null>(null)
  const [targets, setTargets] = useState<PersonalTargets | null>(null)
  const [targetsFor, setTargetsFor] = useState('')
  const [writeGoal, setWriteGoal] = useState(false)
  const update = <K extends keyof Profile>(key: K, value: Profile[K]) => setForm(current => ({ ...current, [key]: value }))
  const touch = (key: string) => setTouched(current => current.includes(key) ? current : [...current, key])
  const toggle = (key: string) => setOpen(current => current === key ? null : key)
  const icons = [UserRound, Sparkles, Dumbbell, Moon, Check]
  const Icon = icons[step - 1]
  const wUnit = weightUnitOf(form)
  const hUnit = heightUnitOf(form)
  const metric = wUnit === 'kg'

  const pickGender = (gender: string) => {
    const body = typicalBody(gender)
    setForm(current => ({
      ...current,
      gender,
      heightCm: touched.includes('height') ? current.heightCm : body.heightCm,
      weightKg: touched.includes('weight') ? current.weightKg : body.weightKg,
      targetWeightKg: touched.includes('target') ? current.targetWeightKg : (touched.includes('weight') ? current.weightKg : body.weightKg)
    }))
  }

  // targets are computed (AI + formula) when the last step opens, and again if the answers changed
  const answersKey = JSON.stringify({ ...form, name: '', avatar: '' })
  useEffect(() => {
    if (step !== 5 || targetsFor === answersKey) return
    let cancelled = false
    setTargets(null)
    onTargets(form).then(result => { if (!cancelled) { setTargets(result); setTargetsFor(answersKey) } })
    return () => { cancelled = true }
  }, [step, answersKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const [finishing, setFinishing] = useState(false)
  const finish = async () => {
    if (!targets || finishing) return
    setFinishing(true)
    try { await onComplete({ ...form, calorieTarget: targets.calories, proteinTarget: targets.protein, carbsTarget: targets.carbs, fatTarget: targets.fat, waterTarget: targets.water, targetNote: targets.note }) }
    finally { setFinishing(false) }
  }

  const go = (delta: number) => { setOpen(null); setStep(s => s + delta); window.scrollTo({ top: 0 }) }
  const goalChange = form.targetWeightKg - form.weightKg
  const nearestLifestyle = lifestyles.reduce((best, item) => Math.abs(item.steps - form.dailySteps) < Math.abs(best - form.dailySteps) ? item.steps : best, lifestyles[0].steps)

  return <main className="mx-auto min-h-dvh max-w-[430px] bg-paper px-5 pb-8 pt-[max(1.5rem,env(safe-area-inset-top))]">
    <div className="mb-6 flex items-center justify-between">
      <div><div className="text-sm font-semibold tracking-tight text-ember">adafit coach</div><div className="mt-1 text-sm">{t('建立你的自适应计划')}</div></div>
      <span className="flex items-center gap-2"><LangToggle /><span className="text-sm font-medium">{step} / 5</span></span>
    </div>
    <div className="mb-6 grid grid-cols-5 gap-2">{[1, 2, 3, 4, 5].map(item => <div key={item} className={`h-1.5 rounded-full ${item <= step ? 'bg-ink' : 'bg-black/10'}`} />)}</div>
    <div className="mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-lime"><Icon size={26} /></div>

    {step === 1 && <div className="space-y-4">
      <div><h1 className="text-3xl font-medium">{t('先认识你')}</h1><p className="mt-2 text-sm text-black/50">{t('这些信息用于估算能量与训练负荷。')}</p></div>
      <label className="block text-sm font-medium">{t('姓名')}<input className={fieldClass} value={form.name} onChange={e => update('name', e.target.value)} /></label>
      <div><div className="mb-2 text-sm font-medium">{t('性别')}</div><Segmented options={[...sexes]} value={form.gender as typeof sexes[number]} onChange={pickGender} /></div>
      <div>
        <div className="mb-2 text-sm font-medium">{t('常用单位')}</div>
        <Segmented options={['公制 kg · cm', '英制 lb · ft']} value={metric ? '公制 kg · cm' : '英制 lb · ft'} onChange={value => { const m = value.startsWith('公制'); setForm(current => ({ ...current, weightUnit: m ? 'kg' : 'lb', heightUnit: m ? 'cm' : 'ftin' })) }} />
      </div>
      <div className="overflow-hidden rounded-[22px] bg-white shadow-soft">
        <PickerRow label={t('年龄')} display={t('{n} 岁', { n: form.age })} open={open === 'age'} onToggle={() => toggle('age')}>
          <WheelGroup><Wheel items={ageItems} value={form.age} onChange={value => { touch('age'); update('age', value) }} className="w-28" ariaLabel={t('年龄')} /><span className="z-10 flex items-center pr-2 text-sm text-black/45">{t('岁')}</span></WheelGroup>
        </PickerRow>
        <PickerRow label={t('身高')} display={fmtHeight(form.heightCm, hUnit)} open={open === 'height'} onToggle={() => toggle('height')}>
          <HeightWheel cm={form.heightCm} unit={hUnit} onChange={cm => { touch('height'); update('heightCm', cm) }} />
        </PickerRow>
        <PickerRow label={t('体重')} display={fmtWeight(form.weightKg, wUnit)} open={open === 'weight'} onToggle={() => toggle('weight')}>
          <WeightWheel kg={form.weightKg} unit={wUnit} onChange={kg => { touch('weight'); setForm(current => ({ ...current, weightKg: kg, targetWeightKg: touched.includes('target') ? current.targetWeightKg : kg })) }} />
        </PickerRow>
        <PickerRow label={t('目标体重')} display={fmtWeight(form.targetWeightKg, wUnit)} open={open === 'target'} onToggle={() => toggle('target')}>
          <WeightWheel kg={form.targetWeightKg} unit={wUnit} onChange={kg => { touch('target'); update('targetWeightKg', kg) }} />
        </PickerRow>
      </div>
      {!touched.includes('weight') && !touched.includes('height') && <p className="px-1 text-xs leading-5 text-black/40">{t('已按所选性别填入常见身高体重，点一下就能滚动修改。')}</p>}
    </div>}

    {step === 2 && <div className="space-y-5">
      <div><h1 className="text-3xl font-medium">{t('明确目标')}</h1><p className="mt-2 text-sm text-black/50">{t('计划会随执行情况动态变化。')}</p></div>
      <div><div className="mb-2 text-sm font-medium">{t('目标类型')}</div><div className="grid grid-cols-2 gap-2">{(['减脂', '增肌', '增肌减脂', '维持体型', '提升体能'] as const).map(v => <button key={v} onClick={() => update('goalType', v)} className={`min-h-12 rounded-2xl border text-sm font-medium ${form.goalType === v ? 'border-ink bg-ink text-white' : 'border-black/10 bg-white'}`}>{tv(v)}</button>)}</div></div>
      <div className="overflow-hidden rounded-[22px] bg-white shadow-soft">
        <PickerRow label={t('目标周期')} display={t('{n} 周', { n: form.goalWeeks })} open={open === 'weeks'} onToggle={() => toggle('weeks')}>
          <WheelGroup><Wheel items={weekItems} value={form.goalWeeks} onChange={value => update('goalWeeks', value)} className="w-24" ariaLabel={t('目标周期')} /><span className="z-10 flex items-center pr-2 text-sm text-black/45">{t('周')}</span></WheelGroup>
        </PickerRow>
      </div>
      {goalChange !== 0 && <p className="-mt-3 px-1 text-xs text-black/45">{t('目标体重变化 {w}，约每周 {r}', { w: fmtWeight(Math.abs(goalChange), wUnit), r: fmtWeight(Math.abs(goalChange) / form.goalWeeks, wUnit) })}</p>}
      <div>
        <div className="mb-2 text-sm font-medium">{t('目标身材')}<span className="ml-1 font-normal text-black/40">{t('（可多选）')}</span></div>
        <div className="flex flex-wrap gap-1.5">{bodyGoals.map(key => { const chip = t(key); const sep = t('、'); const parts = form.desiredResult.split(sep).map(item => item.trim()).filter(Boolean); const on = parts.includes(chip); return <button key={key} onClick={() => update('desiredResult', (on ? parts.filter(item => item !== chip) : [...parts, chip]).join(sep))} className={`min-h-10 rounded-full px-4 text-xs ${on ? 'bg-ink text-white' : 'bg-white'}`}>{on ? '✓ ' : ''}{chip}</button> })}</div>
        {writeGoal ? <textarea autoFocus className={`${fieldClass} mt-2 min-h-20 py-3`} value={form.desiredResult} onChange={e => update('desiredResult', e.target.value)} placeholder={t('例如：清晰明显的肌肉线条、肩背更宽')} />
          : <button onClick={() => setWriteGoal(true)} className="mt-2 px-1 text-xs text-black/45 underline underline-offset-4">{t('都不符合？自己写')}</button>}
      </div>
      <label className="flex items-center justify-between rounded-2xl bg-white p-4 text-sm font-medium">{t('希望快速见效')}<input type="checkbox" className="h-5 w-5 accent-black" checked={form.quickResult} onChange={e => update('quickResult', e.target.checked)} /></label>
    </div>}

    {step === 3 && <div className="space-y-5">
      <div><h1 className="text-3xl font-medium">{t('训练条件')}</h1><p className="mt-2 text-sm text-black/50">{t('没有某个器械时，系统会自动替换。')}</p></div>
      <div><div className="mb-2 text-sm font-medium">{t('你现在的训练情况？')}</div><div className="space-y-2">{levels.map(level => <OptionCard key={level.value} title={level.title} note={level.note} active={form.trainingLevel === level.value} onClick={() => update('trainingLevel', level.value)} />)}</div></div>
      <div className="overflow-hidden rounded-[22px] bg-white shadow-soft">
        <PickerRow label={t('每周能练几天')} display={t('{n} 天', { n: form.weeklyTrainingDays })} open={open === 'days'} onToggle={() => toggle('days')}>
          <WheelGroup><Wheel items={dayItems} value={form.weeklyTrainingDays} onChange={value => update('weeklyTrainingDays', value)} className="w-20" ariaLabel={t('每周能练几天')} /><span className="z-10 flex items-center pr-2 text-sm text-black/45">{t('天')}</span></WheelGroup>
        </PickerRow>
        <PickerRow label={t('每次练多久')} display={t('{n} 分钟', { n: form.sessionDuration })} open={open === 'duration'} onToggle={() => toggle('duration')}>
          <WheelGroup><Wheel items={durationItems} value={form.sessionDuration} onChange={value => update('sessionDuration', value)} className="w-24" ariaLabel={t('每次练多久')} /><span className="z-10 flex items-center pr-2 text-sm text-black/45">{t('分钟')}</span></WheelGroup>
        </PickerRow>
      </div>
      <div><div className="mb-2 text-sm font-medium">{t('训练地点')}</div><Segmented options={['健身房', '家里', '宿舍', '户外']} value={form.trainingLocation} onChange={v => update('trainingLocation', v)} /></div>
      <div>
        <div className="mb-2 text-sm font-medium">{t('有不舒服或受过伤的部位吗？')}</div>
        <div className="flex flex-wrap gap-1.5">
          <button onClick={() => update('injuryNotes', '')} className={`min-h-10 rounded-full px-4 text-xs ${!form.injuryNotes ? 'bg-ink text-white' : 'bg-white'}`}>{!form.injuryNotes ? '✓ ' : ''}{t('没有')}</button>
          {injuryParts.map(part => { const parts = form.injuryNotes.split('、').filter(Boolean); const on = parts.includes(part); return <button key={part} onClick={() => update('injuryNotes', (on ? parts.filter(item => item !== part) : [...parts, part]).join('、'))} className={`min-h-10 rounded-full px-4 text-xs ${on ? 'bg-ember text-white' : 'bg-white'}`}>{on ? '✓ ' : ''}{t(part)}</button> })}
        </div>
      </div>
    </div>}

    {step === 4 && <div className="space-y-5">
      <div><h1 className="text-3xl font-medium">{t('生活节奏')}</h1><p className="mt-2 text-sm text-black/50">{t('恢复能力决定今天该练多重。')}</p></div>
      <div><div className="mb-2 text-sm font-medium">{t('平时一天大概怎么过？')}</div><div className="space-y-2">{lifestyles.map(item => <OptionCard key={item.steps} title={item.title} note={item.note} active={form.dailySteps > 0 && nearestLifestyle === item.steps} onClick={() => update('dailySteps', item.steps)} />)}</div></div>
      <div className="overflow-hidden rounded-[22px] bg-white shadow-soft">
        <PickerRow label={t('通常入睡')} display={form.sleepTime} open={open === 'sleep'} onToggle={() => toggle('sleep')}><TimeWheel value={form.sleepTime} onChange={value => update('sleepTime', value)} /></PickerRow>
        <PickerRow label={t('通常起床')} display={form.wakeTime} open={open === 'wake'} onToggle={() => toggle('wake')}><TimeWheel value={form.wakeTime} onChange={value => update('wakeTime', value)} /></PickerRow>
        <PickerRow label={t('工作/学习压力')} display={t(stressLabels[form.workStress - 1] || '一般')} open={open === 'stress'} onToggle={() => toggle('stress')}>
          <WheelGroup><Wheel items={stressLabels.map((label, index) => ({ value: index + 1, label: t(label) }))} value={form.workStress} onChange={value => update('workStress', value)} className="w-56" ariaLabel={t('工作/学习压力')} /></WheelGroup>
        </PickerRow>
        <PickerRow label={t('知道确切步数？')} display={form.dailySteps ? form.dailySteps.toLocaleString() : '—'} open={open === 'steps'} onToggle={() => toggle('steps')}>
          <WheelGroup><Wheel items={stepItems.map(item => ({ ...item, label: item.value.toLocaleString() }))} value={form.dailySteps || 6000} onChange={value => update('dailySteps', value)} className="w-32" ariaLabel={t('每天步数')} /><span className="z-10 flex items-center pr-2 text-sm text-black/45">{t('步')}</span></WheelGroup>
        </PickerRow>
      </div>
      <label className="flex items-center justify-between rounded-2xl bg-white p-4 text-sm font-medium">{t('饮食规律')}<input type="checkbox" className="h-5 w-5 accent-black" checked={form.regularDiet} onChange={e => update('regularDiet', e.target.checked)} /></label>
      <label className="flex items-center justify-between rounded-2xl bg-white p-4 text-sm font-medium">{t('经常外食')}<input type="checkbox" className="h-5 w-5 accent-black" checked={form.eatsOutOften} onChange={e => update('eatsOutOften', e.target.checked)} /></label>
    </div>}

    {step === 5 && <div className="space-y-5">
      <div><h1 className="text-3xl font-medium">{t('你的专属目标')}</h1><p className="mt-2 text-sm text-black/50">{t('根据你填写的每一项数据计算，不是通用模板。')}</p></div>
      {!targets ? <div className="grid min-h-56 place-items-center rounded-[22px] bg-white text-center text-sm text-black/50 shadow-soft"><div><RefreshCw className="mx-auto mb-3 animate-spin text-ember" />{t('AI 正在按你的数据计算…')}</div></div> : <>
        <div className="overflow-hidden rounded-[22px] bg-ink text-white">
          <div className="border-b border-white/10 p-5"><div className="text-xs text-white/50">{t('首个训练周期')}</div><div className="mt-2 text-2xl font-medium">{t('{n} 周', { n: form.goalWeeks })} · {tv(form.goalType)}</div>{targets.weeklyChangeKg !== 0 && <div className="mt-1 text-xs text-white/55">{t('计划每周体重变化 {w}', { w: `${targets.weeklyChangeKg > 0 ? '+' : '−'}${fmtWeight(Math.abs(targets.weeklyChangeKg), wUnit)}` })}</div>}</div>
          <div className="grid grid-cols-3 divide-x divide-white/10 p-5 text-center"><div><strong className="tabular block text-xl text-lime">{targets.calories}</strong><span className="text-xs text-white/50">kcal</span></div><div><strong className="tabular block text-xl text-lime">{targets.protein}g</strong><span className="text-xs text-white/50">{t('蛋白质')}</span></div><div><strong className="tabular block text-xl text-lime">{targets.water / 1000}L</strong><span className="text-xs text-white/50">{t('饮水')}</span></div></div>
          <div className="grid grid-cols-2 gap-px border-t border-white/10 bg-white/10 text-center text-xs"><span className="bg-ink py-2.5 text-white/60">{t('碳水')} <b className="tabular font-medium text-white">{targets.carbs}g</b></span><span className="bg-ink py-2.5 text-white/60">{t('脂肪')} <b className="tabular font-medium text-white">{targets.fat}g</b></span></div>
        </div>
        <div className="rounded-2xl bg-white p-4 text-sm leading-6 shadow-soft"><strong className="flex items-center gap-1.5"><Sparkles size={15} className="text-ember" />{targets.source === 'ai' ? t('AI 的依据') : t('计算依据')}</strong><p className="mt-1 text-black/60">{targets.note}</p></div>
      </>}
      <div className="rounded-2xl border border-black/8 bg-white p-4 text-sm leading-7"><strong>{t('第 1 周重点')}</strong><p className="text-black/55">{t('建立训练节奏，不追求极限重量；完成每次训练反馈，系统会从第 2 周开始自适应调整。')}</p></div>
    </div>}

    <div className="mt-8 flex gap-3">
      {step > 1 && <button onClick={() => go(-1)} aria-label={t('上一步')} className="grid h-12 w-12 place-items-center rounded-2xl border border-black/10 bg-white"><ArrowLeft size={20} /></button>}
      <button onClick={() => step < 5 ? go(1) : finish()} disabled={!form.name.trim() || (step === 2 && !form.desiredResult.trim()) || (step === 3 && !form.trainingLevel) || (step === 4 && !form.dailySteps) || (step === 5 && (!targets || finishing))} className={`${primaryButton} flex flex-1 items-center justify-center gap-2 disabled:opacity-70`}>{step < 5 ? <>{t('继续')} <ArrowRight size={18} /></> : !targets ? <><RefreshCw size={17} className="animate-spin" />{t('正在计算你的目标…')}</> : finishing ? <><RefreshCw size={17} className="animate-spin" />{t('正在生成你的计划…')}</> : <>{t('进入计划')} <Check size={18} /></>}</button>
    </div>
  </main>
}
