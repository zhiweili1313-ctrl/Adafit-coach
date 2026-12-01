import { Wheel, WheelGroup, range } from './Wheel'
import { cmToIn, inToCm, kgToLb, lbToKg, type HeightUnit, type WeightUnit } from '../services/units'
import { t } from '../i18n'

const kgItems = range(30, 200, 0.5)
const lbItems = range(66, 440, 1)
const cmItems = range(130, 220, 1)
const ftItems = range(4, 7, 1, '′')
const inItems = range(0, 11, 1, '″')

/** Body weight wheel; value is always kg, shown in the user's unit. */
export function WeightWheel({ kg, unit, onChange }: { kg: number; unit: WeightUnit; onChange: (kg: number) => void }) {
  return <WheelGroup>
    {unit === 'kg'
      ? <Wheel items={kgItems} value={Math.round(kg * 2) / 2} onChange={value => onChange(value)} className="w-28" ariaLabel={t('体重')} />
      : <Wheel items={lbItems} value={Math.round(kgToLb(kg))} onChange={value => onChange(Math.round(lbToKg(value) * 10) / 10)} className="w-28" ariaLabel={t('体重')} />}
    <span className="z-10 flex items-center pr-2 text-sm text-black/45">{unit}</span>
  </WheelGroup>
}

/** Height wheel; value is always cm, shown as cm or feet + inches. */
export function HeightWheel({ cm, unit, onChange }: { cm: number; unit: HeightUnit; onChange: (cm: number) => void }) {
  if (unit === 'cm') return <WheelGroup>
    <Wheel items={cmItems} value={Math.round(cm)} onChange={onChange} className="w-28" ariaLabel={t('身高')} />
    <span className="z-10 flex items-center pr-2 text-sm text-black/45">cm</span>
  </WheelGroup>
  const total = Math.round(cmToIn(cm))
  const ft = Math.min(7, Math.max(4, Math.floor(total / 12)))
  const inch = total - ft * 12
  return <WheelGroup>
    <Wheel items={ftItems} value={ft} onChange={value => onChange(Math.round(inToCm(value * 12 + inch)))} className="w-20" ariaLabel={t('英尺')} />
    <Wheel items={inItems} value={Math.min(11, Math.max(0, inch))} onChange={value => onChange(Math.round(inToCm(ft * 12 + value)))} className="w-20" ariaLabel={t('英寸')} />
  </WheelGroup>
}

const hours = range(0, 23).map(item => ({ ...item, label: String(item.value).padStart(2, '0') }))
const minutes = range(0, 55, 5).map(item => ({ ...item, label: String(item.value).padStart(2, '0') }))

/** "HH:MM" time wheel in 5-minute steps, like the iOS clock picker. */
export function TimeWheel({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [h, m] = (value || '00:00').split(':').map(Number)
  const minute = Math.round((m || 0) / 5) * 5 % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return <WheelGroup>
    <Wheel items={hours} value={h || 0} onChange={next => onChange(`${pad(next)}:${pad(minute)}`)} className="w-20" ariaLabel={t('小时')} />
    <span className="z-10 flex items-center text-xl">:</span>
    <Wheel items={minutes} value={minute} onChange={next => onChange(`${pad(h || 0)}:${pad(next)}`)} className="w-20" ariaLabel={t('分钟')} />
  </WheelGroup>
}
