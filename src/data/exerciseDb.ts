import type { Exercise } from '../types'
import { getLang, t, tv, type Lang } from '../i18n'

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
 * Base URL of the licensed exercise media (a folder containing images/ and videos/).
 * Default: the dataset repo's media via jsDelivr, pinned to a commit so files never shift.
 * Media is (c) Gym visual, used under the project's licence; VITE_EXERCISE_MEDIA_BASE overrides
 * the location (e.g. a self-hosted copy) and an empty value turns images off.
 */
const DEFAULT_MEDIA_BASE = 'https://cdn.jsdelivr.net/gh/hasaneyldrm/exercises-dataset@7455efae41b330c265e7cd4b78dfa848e7ce5ebd'
const configuredBase = import.meta.env.VITE_EXERCISE_MEDIA_BASE as string | undefined
export const mediaBase = (configuredBase ?? DEFAULT_MEDIA_BASE).replace(/\/$/, '')

/** Dataset media for the app's built-in exercises (matched by movement). */
const curatedMedia: Record<string, [string, string]> = {"bench": ["0025-EIeI8Vf.jpg", "0025-EIeI8Vf.gif"], "pulldown": ["0150-eYnzaCm.jpg", "0150-eYnzaCm.gif"], "row": ["0861-fUBheHs.jpg", "0861-fUBheHs.gif"], "squat": ["0043-qXTaZnJ.jpg", "0043-qXTaZnJ.gif"], "rdl": ["0085-wQ2c4XD.jpg", "0085-wQ2c4XD.gif"], "shoulder": ["0405-znQUdHY.jpg", "0405-znQUdHY.gif"], "curl": ["0294-NbVPDMW.jpg", "0294-NbVPDMW.gif"], "pushdown": ["0201-3ZflifB.jpg", "0201-3ZflifB.gif"], "pushup": ["0662-I4hDWkc.jpg", "0662-I4hDWkc.gif"], "pullup": ["0652-lBDjFxJ.jpg", "0652-lBDjFxJ.gif"], "lunge": ["3470-kMzUs9Y.jpg", "3470-kMzUs9Y.gif"], "burpee": ["1160-dK9394r.jpg", "1160-dK9394r.gif"], "mountain-climber": ["0630-RJgzwny.jpg", "0630-RJgzwny.gif"], "outdoor-run": ["0685-oLrKqDH.jpg", "0685-oLrKqDH.gif"], "treadmill": ["3666-rjiM4L3.jpg", "3666-rjiM4L3.gif"], "bike": ["0798-a8VDgLw.jpg", "0798-a8VDgLw.gif"], "elliptical": ["2141-rjtuP6X.jpg", "2141-rjtuP6X.gif"], "jump-rope": ["2612-e1e76I2.jpg", "2612-e1e76I2.gif"], "stair-climber": ["2311-j9Q5crt.jpg", "2311-j9Q5crt.gif"]}

/** Image + GIF URLs for any exercise: library entries carry their own, built-in ones use the map above. */
export function mediaFor(exercise: { id: string; image?: string; gif?: string }) {
  if (exercise.image || exercise.gif) return { image: exercise.image, gif: exercise.gif }
  const baseId = exercise.id.replace(/-alt-\d+$/, '') === exercise.id ? exercise.id : ''
  const files = mediaBase && baseId ? curatedMedia[baseId] : undefined
  return files ? { image: `${mediaBase}/images/${files[0]}`, gif: `${mediaBase}/videos/${files[1]}` } : {}
}

export const mediaAttribution = '© Gym visual — https://gymvisual.com/'

export const bodyLabels: Record<DbExercise['b'], string> = {
  chest: '胸', back: '背', shoulders: '肩', arms: '手臂', legs: '腿', core: '腹', cardio: '有氧', other: '其他'
}

const cache: Partial<Record<Lang, Promise<DbExercise[]>>> = {}

/**
 * Loaded on demand so the 1300+ exercise list does not slow the first screen.
 * In English, names and steps come from exerciseDb.en.json; equipment and muscles
 * keep their Chinese keys (used by filters) and are translated for display with tv().
 */
export function loadExerciseDb(lang: Lang = getLang()) {
  cache[lang] ||= import('./exerciseDb.json').then(async module => {
    const items = module.default as DbExercise[]
    if (lang !== 'en') return items
    const english = (await import('./exerciseDb.en.json')).default as unknown as Record<string, [string, string[]]>
    return items.map(item => english[item.i] ? { ...item, n: english[item.i][0], st: english[item.i][1].length ? english[item.i][1] : item.st } : item)
  })
  return cache[lang]!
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
    cues: t('主要锻炼：{t}', { t: tv(item.t) }) + (item.s.length ? t('；协同：{s}', { s: item.s.map(tv).join(getLang() === 'en' ? ', ' : '、') }) : ''),
    steps: item.st,
    mistakes: [],
    alternatives
  }
}
