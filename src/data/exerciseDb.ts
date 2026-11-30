import type { Exercise } from '../types'

/** Compact record from exerciseDb.json (see exerciseDb.NOTICE.md). */
export interface DbExercise {
  i: string
  n: string
  e: string
  b: 'chest' | 'back' | 'shoulders' | 'arms' | 'legs' | 'core' | 'cardio' | 'other'
  q: string
  t: string
  s: string[]
  st: string[]
  /** Media file names from the dataset (images/…jpg, videos/…gif). The files themselves are not bundled. */
  m: string
  g: string
}

/**
 * Base URL of licensed exercise media (a folder containing images/ and videos/).
 * Empty by default: the dataset's media is (c) Gym visual and needs its own licence,
 * so the app shows drawn placeholders until this is configured.
 */
export const mediaBase = (import.meta.env.VITE_EXERCISE_MEDIA_BASE as string | undefined)?.replace(/\/$/, '') || ''
export const mediaAttribution = '© Gym visual — https://gymvisual.com/'

export const bodyLabels: Record<DbExercise['b'], string> = {
  chest: '胸', back: '背', shoulders: '肩', arms: '手臂', legs: '腿', core: '腹', cardio: '有氧', other: '其他'
}

let cache: Promise<DbExercise[]> | null = null

/** Loaded on demand so the 1300+ exercise list does not slow the first screen. */
export function loadExerciseDb() {
  cache ||= import('./exerciseDb.json').then(module => module.default as DbExercise[])
  return cache
}

export function dbToExercise(item: DbExercise, all: DbExercise[] = []): Exercise {
  const isStretch = (name: string) => /拉伸|放松|绕环/.test(name)
  const alternatives = isStretch(item.n) ? [] : all
    .filter(other => other.i !== item.i && other.t === item.t && other.b === item.b && !isStretch(other.n))
    .sort((a, b) => Number(a.q === item.q) - Number(b.q === item.q))
    .slice(0, 4).map(other => other.n)
  return {
    id: `db-${item.i}`,
    name: item.n,
    muscle: bodyLabels[item.b],
    equipment: item.q,
    difficulty: '',
    risk: '',
    sets: 3,
    reps: '8-12',
    weight: '',
    lastWeight: '',
    image: mediaBase && item.m ? `${mediaBase}/images/${item.m}` : undefined,
    gif: mediaBase && item.g ? `${mediaBase}/videos/${item.g}` : undefined,
    cues: `主要锻炼：${item.t}${item.s.length ? `；协同：${item.s.join('、')}` : ''}`,
    steps: item.st,
    mistakes: [],
    alternatives
  }
}
