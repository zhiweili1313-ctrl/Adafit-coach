import { t, tv } from '../i18n'
import { Bot, Droplets, Minus, Pencil, Plus, Sparkles, Trash2, Utensils } from 'lucide-react'
import type { AppData, FoodLog } from '../types'
import { Card, IconButton, PageHeader, ProgressBar, Ring } from '../components/ui'
import { formatLocalDate, localDateString } from '../services/dateUtils'

const mealOrder = ['早餐', '午餐', '晚餐', '加餐']

export default function Nutrition({ data, onAdd, onEdit, onDelete, onWaterChange, onNutritionPlan }: { data: AppData; onAdd: (meal?: string) => void; onEdit: (food: FoodLog) => void; onDelete: (id: string) => void; onWaterChange: (value: number) => void; onNutritionPlan: () => void }) {
  const today = localDateString()
  const todayFoods = data.foods.filter(food => (food.loggedDate || today) === today)
  const totals = todayFoods.reduce((a, f) => ({ calories: a.calories + f.calories, protein: a.protein + f.protein, carbs: a.carbs + f.carbs, fat: a.fat + f.fat }), { calories: 0, protein: 0, carbs: 0, fat: 0 })
  const grouped = todayFoods.reduce<Record<string, FoodLog[]>>((a, food) => { (a[food.meal] ||= []).push(food); return a }, {})
  const meals = [...mealOrder, ...Object.keys(grouped).filter(meal => !mealOrder.includes(meal))]
  const waterPercent = data.plan.waterTarget ? data.checkin.waterMl / data.plan.waterTarget * 100 : 0
  const waterStatus = data.checkin.waterMl >= data.plan.waterTarget ? t('今日饮水目标已完成') : t('还需 {n} ml', { n: Math.max(0, data.plan.waterTarget - data.checkin.waterMl) })
  const caloriePct = data.plan.calorieTarget ? Math.round(totals.calories / data.plan.calorieTarget * 100) : 0
  const remaining = data.plan.calorieTarget - totals.calories

  return <div>
    <PageHeader title={t('饮食')} subtitle={formatLocalDate(new Date(), { month: 'long', day: 'numeric', weekday: 'long' })} action={<IconButton dark title={t('添加食物')} onClick={() => onAdd()}><Plus size={21} /></IconButton>} />

    <div className="grid grid-cols-2 gap-3">
      <Card className="flex flex-col items-center !px-3">
        <span className="self-start text-xs text-black/45">{t('热量')}</span>
        <div className="mt-2"><Ring value={caloriePct} size={108}><div><strong className="tabular block text-xl font-normal">{caloriePct}%</strong></div></Ring></div>
        <p className="tabular mt-3 text-center text-sm"><span className="text-ember">{totals.calories}</span> / {data.plan.calorieTarget}<span className="block text-xs text-black/40">{remaining >= 0 ? t('还可摄入 {n} kcal', { n: remaining }) : t('超出 {n} kcal', { n: -remaining })}</span></p>
      </Card>
      <Card className="flex flex-col justify-between gap-4 !p-4">
        <Macro label={t('蛋白质')} value={totals.protein} target={data.plan.proteinTarget} />
        <Macro label={t('碳水')} value={totals.carbs} />
        <Macro label={t('脂肪')} value={totals.fat} />
      </Card>
    </div>

    <button onClick={onNutritionPlan} className="mt-3 flex min-h-16 w-full items-center gap-3 rounded-[26px] bg-ink px-5 text-left text-white active:scale-[.99]"><Sparkles size={20} className="text-ember" /><span className="min-w-0 flex-1"><strong className="block text-sm font-medium">{t('生成我的今日饮食计划')}</strong><small className="text-white/55">{t('结合身材目标、训练和今日状态')}</small></span></button>

    <Card className="mt-3">
      <div className="flex items-start justify-between gap-3">
        <div><span className="flex items-center gap-1 text-xs text-black/45"><Droplets size={13} /> {t('饮水 · AI 目标')} {data.plan.waterTarget} ml</span><p className="tabular mt-1 text-[34px] font-normal leading-none tracking-tight">{data.checkin.waterMl}<span className="text-base text-black/35"> ml</span></p></div>
        <span className="mt-1 text-xs text-black/45">{waterStatus}</span>
      </div>
      <div className="mt-4"><ProgressBar value={waterPercent} color="bg-[#5a8fd6]" /></div>
      <div className="mt-4 grid grid-cols-[48px_1fr_48px] gap-2"><button onClick={() => onWaterChange(Math.max(0, data.checkin.waterMl - 250))} title={t('减少250毫升')} aria-label={t('减少250毫升')} className="grid h-12 place-items-center rounded-full bg-paper"><Minus size={18} /></button><input inputMode="numeric" value={data.checkin.waterMl || ''} onFocus={event => event.currentTarget.select()} onChange={event => onWaterChange(Math.max(0, Number(event.target.value.replace(/\D/g, '')) || 0))} className="tabular min-w-0 rounded-full bg-paper px-3 text-center text-sm outline-none" placeholder={t('输入实际饮水 ml')} /><button onClick={() => onWaterChange(data.checkin.waterMl + 250)} title={t('增加250毫升')} aria-label={t('增加250毫升')} className="grid h-12 place-items-center rounded-full bg-ink text-white"><Plus size={18} /></button></div>
      <p className="mt-3 text-[11px] leading-5 text-black/40">{t('根据体重、训练和今日状态生成；出汗较多时会提高。')}</p>
    </Card>

    <h2 className="mb-3 mt-6 text-lg font-medium">{t('今日餐次')}</h2>
    <div className="space-y-3">{meals.map(meal => {
      const foods = grouped[meal] || []
      if (!foods.length) return <button key={meal} onClick={() => onAdd(meal)} className="flex min-h-14 w-full items-center gap-3 rounded-[22px] border border-dashed border-black/20 px-5 text-left text-sm text-black/50"><Plus size={16} /> {t('记录{meal}', { meal: tv(meal) })}</button>
      return <Card key={meal} className="!p-0">
        <div className="flex items-center justify-between px-5 pb-1 pt-4"><h3 className="font-medium">{tv(meal)}</h3><span className="tabular text-xs text-black/40">{foods.reduce((sum, food) => sum + food.calories, 0)} kcal</span></div>
        {foods.map(food => <div key={food.id} className="flex items-center gap-3 border-t border-black/[.05] px-5 py-3 first-of-type:border-0">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-paper"><Utensils size={16} /></span>
          <span className="min-w-0 flex-1"><strong className="block truncate text-sm font-medium">{food.name}{food.estimated && <span className="ml-2 rounded-full bg-mist px-2 py-0.5 text-[9px] font-normal text-mist-ink">{t('AI估算')}</span>}</strong><small className="block truncate text-black/45">{food.amount} {t('· 蛋白质')} {food.protein}g</small></span>
          <span className="tabular shrink-0 text-sm">{food.calories}</span>
          <button onClick={() => onEdit(food)} title={t('编辑')} aria-label={t('编辑')} className="grid h-8 w-8 place-items-center"><Pencil size={16} className="text-black/35" /></button>
          <button onClick={() => onDelete(food.id)} title={t('删除')} aria-label={t('删除')} className="grid h-8 w-8 place-items-center"><Trash2 size={16} className="text-black/25" /></button>
        </div>)}
        <button onClick={() => onAdd(meal)} className="flex min-h-11 w-full items-center gap-2 border-t border-black/[.05] px-5 text-xs text-black/45"><Plus size={14} /> {t('再加一项')}</button>
      </Card>
    })}</div>

    <section className="mt-3 rounded-[26px] bg-mist p-5"><h3 className="flex items-center gap-1.5 text-xs font-medium text-mist-ink"><Bot size={14} /> {t('AI 饮食建议')}</h3><p className="mt-2 text-sm leading-6 text-black/65">{!todayFoods.length ? t('记录第一餐后，AI 会根据剩余热量和蛋白质给出建议。也可以点右下角直接告诉 AI 你吃了什么。') : totals.protein < data.plan.proteinTarget - 30 ? t('今天还差 {n}g 蛋白质，下一餐优先瘦肉、鱼、蛋或低脂奶。', { n: data.plan.proteinTarget - totals.protein }) : t('蛋白质已接近目标，后续保持总热量稳定并补充蔬菜。')}</p></section>
  </div>
}

function Macro({ label, value, target }: { label: string; value: number; target?: number }) {
  return <div>
    <div className="flex items-baseline justify-between gap-2"><span className="text-[11px] uppercase tracking-wide text-black/45">{label}</span><span className="tabular text-xs">{value}g{target ? <span className="text-black/35"> / {target}g</span> : ''}</span></div>
    {target ? <div className="mt-1.5"><ProgressBar value={value / target * 100} /></div> : <div className="mt-1.5 h-1.5 rounded-full bg-black/[.04]" />}
  </div>
}
