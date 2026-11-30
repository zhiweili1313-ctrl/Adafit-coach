import type { Exercise } from '../types'
import { getLang, t, tv, type Lang } from '../i18n'
import { exercises as builtInExercises } from './exercises'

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
  /** Two public-domain photos (start/end position) from free-exercise-db, when matched. */
  p?: [string, string]
}

/**
 * Base URL of exercise media (a folder containing images/ and videos/), e.g.
 * https://cdn.jsdelivr.net/gh/hasaneyldrm/exercises-dataset@7455efae41b330c265e7cd4b78dfa848e7ce5ebd
 * Off by default: the dataset's media is (c) Gym visual and is not covered by its MIT licence.
 * Only set VITE_EXERCISE_MEDIA_BASE once you hold a licence from Gym visual.
 */
export const mediaBase = ((import.meta.env.VITE_EXERCISE_MEDIA_BASE as string | undefined) || '').replace(/\/$/, '')

/** Dataset media for the app's built-in exercises (matched by movement). */
const curatedMedia: Record<string, [string, string]> = {"bench": ["0025-EIeI8Vf.jpg", "0025-EIeI8Vf.gif"], "pulldown": ["0150-eYnzaCm.jpg", "0150-eYnzaCm.gif"], "row": ["0861-fUBheHs.jpg", "0861-fUBheHs.gif"], "squat": ["0043-qXTaZnJ.jpg", "0043-qXTaZnJ.gif"], "rdl": ["0085-wQ2c4XD.jpg", "0085-wQ2c4XD.gif"], "shoulder": ["0405-znQUdHY.jpg", "0405-znQUdHY.gif"], "curl": ["0294-NbVPDMW.jpg", "0294-NbVPDMW.gif"], "pushdown": ["0201-3ZflifB.jpg", "0201-3ZflifB.gif"], "pushup": ["0662-I4hDWkc.jpg", "0662-I4hDWkc.gif"], "pullup": ["0652-lBDjFxJ.jpg", "0652-lBDjFxJ.gif"], "lunge": ["3470-kMzUs9Y.jpg", "3470-kMzUs9Y.gif"], "burpee": ["1160-dK9394r.jpg", "1160-dK9394r.gif"], "mountain-climber": ["0630-RJgzwny.jpg", "0630-RJgzwny.gif"], "outdoor-run": ["0685-oLrKqDH.jpg", "0685-oLrKqDH.gif"], "treadmill": ["3666-rjiM4L3.jpg", "3666-rjiM4L3.gif"], "bike": ["0798-a8VDgLw.jpg", "0798-a8VDgLw.gif"], "elliptical": ["2141-rjtuP6X.jpg", "2141-rjtuP6X.gif"], "jump-rope": ["2612-e1e76I2.jpg", "2612-e1e76I2.gif"], "stair-climber": ["2311-j9Q5crt.jpg", "2311-j9Q5crt.gif"]}

/**
 * Public-domain exercise photos from yuhonas/free-exercise-db (The Unlicense), via jsDelivr pinned
 * to a commit. Used when no licensed Gym visual media is configured.
 */
export const photoBase = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5/exercises'
export const photoCredit = 'free-exercise-db (public domain)'

/** free-exercise-db photos for the app's built-in exercises (matched by movement). */
const curatedPhotos: Record<string, [string, string]> = {"bench": ["Barbell_Bench_Press_-_Medium_Grip/0.jpg", "Barbell_Bench_Press_-_Medium_Grip/1.jpg"], "pulldown": ["Wide-Grip_Lat_Pulldown/0.jpg", "Wide-Grip_Lat_Pulldown/1.jpg"], "row": ["Seated_Cable_Rows/0.jpg", "Seated_Cable_Rows/1.jpg"], "squat": ["Barbell_Full_Squat/0.jpg", "Barbell_Full_Squat/1.jpg"], "rdl": ["Romanian_Deadlift/0.jpg", "Romanian_Deadlift/1.jpg"], "shoulder": ["Seated_Dumbbell_Press/0.jpg", "Seated_Dumbbell_Press/1.jpg"], "curl": ["Dumbbell_Bicep_Curl/0.jpg", "Dumbbell_Bicep_Curl/1.jpg"], "pushdown": ["Triceps_Pushdown/0.jpg", "Triceps_Pushdown/1.jpg"], "pushup": ["Pushups/0.jpg", "Pushups/1.jpg"], "pullup": ["Pullups/0.jpg", "Pullups/1.jpg"], "body-squat": ["Bodyweight_Squat/0.jpg", "Bodyweight_Squat/1.jpg"], "lunge": ["Bodyweight_Walking_Lunge/0.jpg", "Bodyweight_Walking_Lunge/1.jpg"], "plank": ["Plank/0.jpg", "Plank/1.jpg"], "mountain-climber": ["Mountain_Climbers/0.jpg", "Mountain_Climbers/1.jpg"], "treadmill": ["Walking_Treadmill/0.jpg", "Walking_Treadmill/1.jpg"], "bike": ["Bicycling_Stationary/0.jpg", "Bicycling_Stationary/1.jpg"], "elliptical": ["Elliptical_Trainer/0.jpg", "Elliptical_Trainer/1.jpg"], "rowing-cardio": ["Rowing_Stationary/0.jpg", "Rowing_Stationary/1.jpg"], "jump-rope": ["Rope_Jumping/0.jpg", "Rope_Jumping/1.jpg"], "stair-climber": ["Stairmaster/0.jpg", "Stairmaster/1.jpg"]}

/** Photos by exercise name (Chinese and English), filled once the library has loaded. */
const photosByName = new Map<string, [string, string]>()
const nameKey = (name: string) => name.trim().toLowerCase().replace(/[（(].*?[）)]/g, '').replace(/\s+/g, ' ').trim()
function indexPhotos(items: DbExercise[]) {
  for (const item of items) if (item.p) photosByName.set(nameKey(item.n), item.p)
}
/** Built-in exercise ids by name, so plans whose exercises carry other ids (AI plans, swaps) still match. */
const curatedIdByName = new Map(builtInExercises.flatMap(exercise => [[nameKey(exercise.name), exercise.id], [nameKey(t(exercise.name)), exercise.id]] as [string, string][]))

export interface ExerciseVisual { image?: string; gif?: string; frames?: string[] }

/** Picture(s) for any exercise: licensed GIF if configured, else public-domain start/end photos. */
export function mediaFor(exercise: { id: string; name?: string; image?: string; gif?: string; photos?: string[] }): ExerciseVisual {
  if (exercise.image || exercise.gif) return { image: exercise.image, gif: exercise.gif }
  const ownId = /-alt-\d+$/.test(exercise.id) ? '' : exercise.id
  const byName = 'name' in exercise && typeof exercise.name === 'string' ? nameKey(exercise.name) : ''
  const baseId = (ownId && (curatedPhotos[ownId] || curatedMedia[ownId]) ? ownId : '') || (byName ? curatedIdByName.get(byName) || '' : '')
  const files = mediaBase && baseId ? curatedMedia[baseId] : undefined
  if (files) return { image: `${mediaBase}/images/${files[0]}`, gif: `${mediaBase}/videos/${files[1]}` }
  const libraryPhotos = !baseId && byName ? photosByName.get(byName) : undefined
  const photos = exercise.photos?.length ? exercise.photos
    : baseId && curatedPhotos[baseId] ? curatedPhotos[baseId].map(path => `${photoBase}/${path}`)
    : libraryPhotos ? libraryPhotos.map(path => `${photoBase}/${path}`) : undefined
  return photos ? { image: photos[0], frames: photos } : {}
}

/** List thumbnail for a library record. */
export function thumbFor(item: DbExercise) {
  if (mediaBase && item.m) return `${mediaBase}/images/${item.m}`
  return item.p ? `${photoBase}/${item.p[0]}` : undefined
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
    indexPhotos(items)
    if (lang !== 'en') return items
    const english = (await import('./exerciseDb.en.json')).default as unknown as Record<string, [string, string[]]>
    const translated = items.map(item => english[item.i] ? { ...item, n: english[item.i][0], st: english[item.i][1].length ? english[item.i][1] : item.st } : item)
    indexPhotos(translated)
    return translated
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
    photos: item.p ? item.p.map(path => `${photoBase}/${path}`) : undefined,
    cues: t('主要锻炼：{t}', { t: tv(item.t) }) + (item.s.length ? t('；协同：{s}', { s: item.s.map(tv).join(getLang() === 'en' ? ', ' : '、') }) : ''),
    steps: item.st,
    mistakes: [],
    alternatives
  }
}
