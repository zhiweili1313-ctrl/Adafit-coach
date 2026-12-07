import { useState } from 'react'
import { ChevronDown, Timer } from 'lucide-react'
import { src, t } from '../i18n'
import type { AppData, WorkoutStatus } from '../types'
import { Modal, fieldClass, primaryButton } from './ui'
import { effortLabel, fmtClock, workoutMs } from '../services/timer'

const feelings = ['精力充沛', '状态不错', '有点累', '筋疲力尽']
const soreParts = ['肩', '手腕', '肘', '腰', '膝盖', '脚踝', '颈椎']

/** Colour along the effort scale: calm grey-blue through to the brand ember. */
function effortColor(effort: number) {
  if (effort <= 3) return '#8aa4b8'
  if (effort <= 6) return '#e9a23b'
  if (effort <= 8) return '#f2732f'
  return '#d9381e'
}

/**
 * End-of-workout check-out, in the spirit of Whoop's activity rating: the timer's total, one tap
 * effort slider 0-10 (number and wording follow the thumb), one tap for how you feel, optional sore spots and a note.
 */
export default function FinishWorkout({ data, onSave, onClose }: { data: AppData; onSave: (status: WorkoutStatus, feedback: string) => void; onClose: () => void }) {
  const [effort, setEffort] = useState(5)
  const [feel, setFeel] = useState('')
  const [sore, setSore] = useState<string[]>([])
  const [note, setNote] = useState('')
  const [noteOpen, setNoteOpen] = useState(false)
  // the clock stops when this sheet opens, so the time shown is the time saved
  const [durationMs] = useState(() => workoutMs(data))
  const sets = Object.values(data.exerciseLogs || {}).reduce((sum, log) => sum + (log.sets || []).filter(set => set.reps || set.weight).length, 0)

  const save = () => {
    const status: WorkoutStatus = { effort, feel, sore, note: note.trim() || undefined, durationMs: durationMs || undefined }
    // the feedback line goes to the AI review and the cloud log, so it stays in Chinese
    const feedback = [
      src('努力程度 {n}/10（{label}）', { n: effort, label: effortLabel(effort) }),
      durationMs ? src('用时 {n} 分钟', { n: Math.round(durationMs / 60000) }) : '',
      feel ? src('感觉：{v}', { v: feel }) : '',
      sore.length ? src('不适部位：{v}', { v: sore.join('、') }) : '',
      note.trim()
    ].filter(Boolean).join('；')
    onSave(status, feedback)
  }

  return <Modal title={t('训练状态')} onClose={onClose}>
    <div className="flex items-center gap-3 rounded-[20px] bg-ink px-4 py-3 text-white">
      <Timer size={18} className="shrink-0 text-white/60" />
      <span className="min-w-0 flex-1"><strong className="tabular block text-2xl font-normal leading-7">{durationMs ? fmtClock(durationMs) : '—'}</strong><small className="text-white/55">{durationMs ? t('训练时长') : t('这次没有计时')}</small></span>
      <span className="text-right text-xs text-white/55"><b className="tabular block text-base font-normal text-white">{data.completedExercises.length}/{data.plan.exercises.length}</b>{t('动作')}</span>
      <span className="text-right text-xs text-white/55"><b className="tabular block text-base font-normal text-white">{sets}</b>{t('组')}</span>
    </div>

    <h3 className="mt-5 text-sm font-medium">{t('这次训练有多累？')}</h3>
    <div className="mt-2 rounded-[20px] bg-white px-4 pb-3 pt-4 shadow-soft">
      <div className="flex items-end justify-center gap-2">
        <strong className="tabular text-[56px] font-normal leading-none transition-colors" style={{ color: effortColor(effort) }}>{effort}</strong>
        <span className="mb-1.5 text-sm text-black/35">/ 10</span>
      </div>
      <p className="mt-1 text-center text-base font-medium transition-colors" style={{ color: effortColor(effort) }} aria-live="polite">{t(effortLabel(effort))}</p>
      <input type="range" min={0} max={10} step={1} value={effort} onChange={event => setEffort(Number(event.target.value))} aria-label={t('努力程度')} aria-valuetext={`${effort} · ${t(effortLabel(effort))}`}
        className="effort-range mt-3 w-full" style={{ ['--fill' as string]: `${effort * 10}%`, ['--tone' as string]: effortColor(effort) }} />
      <div className="mt-1 flex justify-between text-[10px] text-black/35"><span>0</span><span>{t('适中')}</span><span>10</span></div>
    </div>

    <h3 className="mt-5 text-sm font-medium">{t('现在感觉怎么样？')}</h3>
    <div className="mt-2 grid grid-cols-2 gap-2">{feelings.map(item => <button key={item} onClick={() => setFeel(feel === item ? '' : item)} className={`min-h-11 rounded-2xl text-sm ${feel === item ? 'bg-ink text-white' : 'bg-white shadow-soft'}`}>{t(item)}</button>)}</div>

    <h3 className="mt-5 text-sm font-medium">{t('有没有哪里不舒服？')}</h3>
    <div className="mt-2 flex flex-wrap gap-2">
      <button onClick={() => setSore([])} className={`min-h-9 rounded-full px-3.5 text-xs ${sore.length === 0 ? 'bg-ink text-white' : 'bg-white'}`}>{t('没有')}</button>
      {soreParts.map(part => { const on = sore.includes(part); return <button key={part} onClick={() => setSore(on ? sore.filter(item => item !== part) : [...sore, part])} className={`min-h-9 rounded-full px-3.5 text-xs ${on ? 'bg-ember text-white' : 'bg-white'}`}>{on ? '✓ ' : ''}{t(part)}</button> })}
    </div>

    <button onClick={() => setNoteOpen(value => !value)} className="mt-4 flex items-center gap-1 text-xs text-black/45">{t('补充一句（可不填）')}<ChevronDown size={13} className={noteOpen ? 'rotate-180' : ''} /></button>
    {noteOpen && <textarea autoFocus className={`${fieldClass} mt-2 min-h-20 py-3`} value={note} onChange={event => setNote(event.target.value)} placeholder={t('哪些动作太重、没感觉或不舒服？整体难度如何？下次是否想加重量？')} />}

    <button onClick={save} className={`${primaryButton} mt-5 w-full`}>{t('保存训练')}</button>
    <p className="mt-2 text-center text-[11px] text-black/35">{t('下次的训练量会参考你的打分和感受')}</p>
  </Modal>
}
