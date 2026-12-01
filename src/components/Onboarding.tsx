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
const sexes = ['男', '女', '其他'] as const

/** Body fields start from typical values for the chosen gender until the user changes them. */
function initialForm(profile: Profile): Profile {
  const english = getLang() === 'en'
  const body = typicalBody(profile.gender)
  return {
    ...profile,
    ...body,
    targetWeightKg: body.weightKg,
    desiredResult: '',
    weightUnit: profile.weightUnit ?? (english ? 'lb' : 'kg'),
    heightUnit: profile.heightUnit ?? (english ? 'ftin' : 'cm')
  }
}

export default function Onboarding({ profile, onComplete, onTargets }: { profile: Profile; onComplete: (profile: Profile) => void; onTargets: (profile: Profile) => Promise<PersonalTargets> }) {
  const [step, setStep] = useState(1)
  const [form, setForm] = useState(() => initialForm(profile))
  const [touched, setTouched] = useState<string[]>([])
  const [open, setOpen] = useState<string | null>(null)
  const [targets, setTargets] = useState<PersonalTargets | null>(null)
  const [targetsFor, setTargetsFor] = useState('')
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

  const finish = () => {
    if (!targets) return
    onComplete({ ...form, calorieTarget: targets.calories, proteinTarget: targets.protein, carbsTarget: targets.carbs, fatTarget: targets.fat, waterTarget: targets.water, targetNote: targets.note })
  }

  const go = (delta: number) => { setOpen(null); setStep(s => s + delta); window.scrollTo({ top: 0 }) }
  const goalChange = form.targetWeightKg - form.weightKg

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
      <label className="block text-sm font-medium">{t('目标周期：')}{form.goalWeeks} {t('周')}<input type="range" min="4" max="24" step="2" className="mt-3 w-full accent-black" value={form.goalWeeks} onChange={e => update('goalWeeks', +e.target.value)} /></label>
      {goalChange !== 0 && <p className="-mt-2 text-xs text-black/45">{t('目标体重变化 {w}，约每周 {r}', { w: fmtWeight(Math.abs(goalChange), wUnit), r: fmtWeight(Math.abs(goalChange) / form.goalWeeks, wUnit) })}</p>}
      <div>
        <div className="mb-2 text-sm font-medium">{t('目标身材')}</div>
        <div className="flex flex-wrap gap-1.5">{['清晰的肌肉线条', '肩背更宽', '腰腹更紧致', '臀腿更有力', '整体更匀称', '体能更好'].map(key => { const chip = t(key); const sep = t('、'); const parts = form.desiredResult.split(sep).map(item => item.trim()).filter(Boolean); const on = parts.includes(chip); return <button key={key} onClick={() => update('desiredResult', (on ? parts.filter(item => item !== chip) : [...parts, chip]).join(sep))} className={`min-h-9 rounded-full px-3.5 text-xs ${on ? 'bg-ink text-white' : 'bg-white'}`}>{on ? '✓ ' : ''}{chip}</button> })}</div>
        <textarea className={`${fieldClass} mt-2 min-h-20 py-3`} value={form.desiredResult} onChange={e => update('desiredResult', e.target.value)} placeholder={t('也可以自己写，例如：清晰明显的肌肉线条、肩背更宽')} />
      </div>
      <label className="flex items-center justify-between rounded-2xl bg-white p-4 text-sm font-medium">{t('希望快速见效')}<input type="checkbox" className="h-5 w-5 accent-black" checked={form.quickResult} onChange={e => update('quickResult', e.target.checked)} /></label>
    </div>}

    {step === 3 && <div className="space-y-5">
      <div><h1 className="text-3xl font-medium">{t('训练条件')}</h1><p className="mt-2 text-sm text-black/50">{t('没有某个器械时，系统会自动替换。')}</p></div>
      <div><div className="mb-2 text-sm font-medium">{t('训练经验')}</div><Segmented options={['新手', '练过一点', '中级', '高级']} value={form.trainingLevel} onChange={v => update('trainingLevel', v)} /></div>
      <label className="block text-sm font-medium">{t('每周训练：')}{form.weeklyTrainingDays} {t('天')}<input type="range" min="1" max="7" className="mt-3 w-full accent-black" value={form.weeklyTrainingDays} onChange={e => update('weeklyTrainingDays', +e.target.value)} /></label>
      <div><div className="mb-2 text-sm font-medium">{t('每次时长')}</div><Segmented options={['20', '40', '60', '90']} value={String(form.sessionDuration)} onChange={v => update('sessionDuration', +v)} /></div>
      <div><div className="mb-2 text-sm font-medium">{t('训练地点')}</div><Segmented options={['健身房', '家里', '宿舍', '户外']} value={form.trainingLocation} onChange={v => update('trainingLocation', v)} /></div>
      <label className="block text-sm font-medium">{t('不适或受伤部位')}<textarea className={`${fieldClass} min-h-20 py-3`} placeholder={t('没有可留空')} value={form.injuryNotes} onChange={e => update('injuryNotes', e.target.value)} /></label>
    </div>}

    {step === 4 && <div className="space-y-5">
      <div><h1 className="text-3xl font-medium">{t('生活节奏')}</h1><p className="mt-2 text-sm text-black/50">{t('恢复能力决定今天该练多重。')}</p></div>
      <div className="overflow-hidden rounded-[22px] bg-white shadow-soft">
        <PickerRow label={t('通常入睡')} display={form.sleepTime} open={open === 'sleep'} onToggle={() => toggle('sleep')}><TimeWheel value={form.sleepTime} onChange={value => update('sleepTime', value)} /></PickerRow>
        <PickerRow label={t('通常起床')} display={form.wakeTime} open={open === 'wake'} onToggle={() => toggle('wake')}><TimeWheel value={form.wakeTime} onChange={value => update('wakeTime', value)} /></PickerRow>
        <PickerRow label={t('每天步数')} display={form.dailySteps.toLocaleString()} open={open === 'steps'} onToggle={() => toggle('steps')}>
          <WheelGroup><Wheel items={stepItems.map(item => ({ ...item, label: item.value.toLocaleString() }))} value={form.dailySteps} onChange={value => update('dailySteps', value)} className="w-32" ariaLabel={t('每天步数')} /><span className="z-10 flex items-center pr-2 text-sm text-black/45">{t('步')}</span></WheelGroup>
        </PickerRow>
      </div>
      <label className="block text-sm font-medium">{t('工作/学习压力：')}{form.workStress} / 5<input type="range" min="1" max="5" className="mt-3 w-full accent-black" value={form.workStress} onChange={e => update('workStress', +e.target.value)} /></label>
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
      <button onClick={() => step < 5 ? go(1) : finish()} disabled={!form.name.trim() || (step === 2 && !form.desiredResult.trim()) || (step === 5 && !targets)} className={`${primaryButton} flex flex-1 items-center justify-center gap-2`}>{step < 5 ? <>{t('继续')} <ArrowRight size={18} /></> : <>{t('进入计划')} <Check size={18} /></>}</button>
    </div>
  </main>
}
