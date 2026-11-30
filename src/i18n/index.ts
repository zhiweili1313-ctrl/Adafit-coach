import { useSyncExternalStore } from 'react'
import { en } from './en'

export type Lang = 'zh' | 'en'
const KEY = 'adafit-lang'
const listeners = new Set<() => void>()

function detect(): Lang {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved === 'zh' || saved === 'en') return saved
  } catch { /* storage unavailable */ }
  return typeof navigator !== 'undefined' && !navigator.language.toLowerCase().startsWith('zh') ? 'en' : 'zh'
}

let current: Lang = detect()
if (typeof document !== 'undefined') document.documentElement.lang = current === 'en' ? 'en' : 'zh-CN'

export const getLang = () => current
export const locale = () => (current === 'en' ? 'en-US' : 'zh-CN')

export function setLang(lang: Lang) {
  current = lang
  try { localStorage.setItem(KEY, lang) } catch { /* ignore */ }
  document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN'
  listeners.forEach(listener => listener())
}

export function useLang(): [Lang, (lang: Lang) => void] {
  const lang = useSyncExternalStore(listener => { listeners.add(listener); return () => listeners.delete(listener) }, getLang, getLang)
  return [lang, setLang]
}

/**
 * Translate a Chinese source string. The Chinese text is the key; English lives in en.ts.
 * `{name}` placeholders are filled from `vars`. Unknown strings fall back to the source text.
 */
export function t(source: string, vars?: Record<string, string | number>) {
  let text = current === 'en' ? (en[source] ?? source) : source
  if (vars) for (const [key, value] of Object.entries(vars)) text = text.split(`{${key}}`).join(String(value))
  return text
}

/** Translate a stored value (meal name, goal type…) for display only. */
export const tv = (value: string) => (current === 'en' ? en[value] ?? value : value)
