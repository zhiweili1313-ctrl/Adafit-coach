import type { Profile } from '../types'

export type WeightUnit = 'kg' | 'lb'
export type HeightUnit = 'cm' | 'ftin'

const LB = 2.20462
export const kgToLb = (kg: number) => kg * LB
export const lbToKg = (lb: number) => lb / LB
export const cmToIn = (cm: number) => cm / 2.54
export const inToCm = (inch: number) => inch * 2.54

export const weightUnitOf = (profile: Pick<Profile, 'weightUnit'>): WeightUnit => profile.weightUnit === 'lb' ? 'lb' : 'kg'
export const heightUnitOf = (profile: Pick<Profile, 'heightUnit'>): HeightUnit => profile.heightUnit === 'ftin' ? 'ftin' : 'cm'
/** Waist and other lengths follow the height unit. */
export const lengthUnitOf = (profile: Pick<Profile, 'heightUnit'>) => heightUnitOf(profile) === 'ftin' ? 'in' : 'cm'

/** Body weight in the user's unit: kg to 0.1, lb to whole pounds. */
export const showWeight = (kg: number, unit: WeightUnit) => unit === 'lb' ? Math.round(kgToLb(kg)) : Math.round(kg * 10) / 10
export const storeWeight = (value: number, unit: WeightUnit) => unit === 'lb' ? Math.round(lbToKg(value) * 10) / 10 : value
export const fmtWeight = (kg: number, unit: WeightUnit) => `${showWeight(kg, unit)} ${unit}`

export const showLength = (cm: number, unit: 'cm' | 'in') => unit === 'in' ? Math.round(cmToIn(cm) * 10) / 10 : Math.round(cm * 10) / 10
export const storeLength = (value: number, unit: 'cm' | 'in') => unit === 'in' ? Math.round(inToCm(value) * 10) / 10 : value

export function feetInches(cm: number) {
  const total = Math.round(cmToIn(cm))
  return { ft: Math.floor(total / 12), inch: total % 12 }
}
export const fmtHeight = (cm: number, unit: HeightUnit) => {
  if (unit === 'cm') return `${Math.round(cm)} cm`
  const { ft, inch } = feetInches(cm)
  return `${ft}′${inch}″`
}

/** Typical adult height/weight used as a starting point when the user picks a gender. */
export function typicalBody(gender: string) {
  if (gender === '女') return { heightCm: 161, weightKg: 56 }
  if (gender === '男') return { heightCm: 174, weightKg: 70 }
  return { heightCm: 167, weightKg: 63 }
}

/** Gym load step for the "lighter" button and the set-weight hint. */
export const loadStep = (unit: WeightUnit, dumbbell: boolean) => unit === 'lb' ? (dumbbell ? 5 : 10) : (dumbbell ? 2 : 5)

/**
 * Convert a load label such as "55 kg" or "40-45 lb" to the user's unit (rounded to plates: 2.5 kg / 5 lb).
 * Labels without a unit (e.g. "自重") are returned unchanged.
 */
export function convertLoad(label: string, unit: WeightUnit) {
  if (!label) return label
  const from = /lbs?\b/i.test(label) ? 'lb' : /kg\b/i.test(label) ? 'kg' : null
  if (!from || from === unit) return label
  return label.replace(/(\d+(?:\.\d+)?)/g, number => {
    const value = Number(number)
    return String(unit === 'lb' ? Math.round(kgToLb(value) / 5) * 5 : Math.round(lbToKg(value) / 2.5) * 2.5)
  }).replace(/kg\b|lbs?\b/gi, unit)
}
