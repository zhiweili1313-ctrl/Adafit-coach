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
  // English counts: "1 sets" -> "1 set"
  return current === 'en' ? text.replace(/(^|[^\d.])1 (set|rep|day|exercise|time|minute|hour|meal|week|session|workout)s\b/g, '$11 $2') : text
}

/**
 * Fill placeholders but keep the Chinese source text. Use for sentences that get saved (plan messages,
 * reasons): they are stored in Chinese and shown with tv(), so they follow the language switch later.
 */
export function src(source: string, vars?: Record<string, string | number>) {
  let text = source
  if (vars) for (const [key, value] of Object.entries(vars)) text = text.split(`{${key}}`).join(String(value))
  return text
}

const CJK = /[一-鿿]/

/** Dictionary keys with {placeholders}, compiled to regexes so saved Chinese sentences can be re-translated. */
let templates: { regex: RegExp; names: string[]; key: string }[] | null = null
function compiledTemplates() {
  templates ||= Object.keys(en).filter(key => key.includes('{')).map(key => {
    const names: string[] = []
    const pattern = key.split(/(\{\w+\})/).map(part => {
      const match = part.match(/^\{(\w+)\}$/)
      if (match) { names.push(match[1]); return '(.+?)' }
      return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    }).join('')
    return { regex: new RegExp(`^${pattern}$`), names, key }
  }).sort((a, b) => b.key.length - a.key.length)
  return templates
}

function translateSaved(text: string, depth = 0): string {
  const trimmed = text.trim()
  if (!trimmed || !CJK.test(trimmed)) return text
  if (en[trimmed]) return en[trimmed]
  if (depth > 3) return text
  // several sentences: translate each one, so a loose template can't swallow the whole text
  const sentences = trimmed.split(/(?<=。)\s*(?=\S)/)
  if (sentences.length > 1) {
    const translated = sentences.map(part => translateSaved(part, depth + 1))
    if (translated.some((part, index) => part !== sentences[index])) return translated.join(' ')
  }
  // sentence splitting drops the final 。, so also try the template with it put back
  const withStop = /[。；]$/.test(trimmed) ? trimmed : `${trimmed}。`
  if (en[withStop]) return en[withStop]
  for (const { regex, names, key } of compiledTemplates()) {
    const match = trimmed.match(regex) || withStop.match(regex)
    if (!match) continue
    let out = en[key]
    names.forEach((name, index) => { out = out.split(`{${name}}`).join(translateSaved(match[index + 1], depth + 1)) })
    return out
  }
  // Sentence by sentence (plan reasons are joined with ；and end with 。)
  const parts = trimmed.split(/(?<=[。；！？])\s*|(?<=[\u4e00-\u9fff])\s+(?=[\u4e00-\u9fff])/).filter(Boolean)
  if (parts.length > 1) {
    const translated = parts.map(part => translateSaved(part.replace(/[；]$/, ''), depth + 1))
    if (translated.every((part, index) => part === parts[index].replace(/[；]$/, ''))) return text
    return translated.map(part => CJK.test(part) || /[.!?。]$/.test(part) ? part : `${part}.`).join(' ')
  }
  const unpunctuated = trimmed.replace(/[。；]$/, '')
  if (unpunctuated !== trimmed) {
    const translated = translateSaved(unpunctuated, depth + 1)
    if (translated !== unpunctuated) return /[.!?]$/.test(translated) ? translated : `${translated}.`
  }
  return text
}

/**
 * Translate a stored value for display only (meal name, goal type, or a sentence the app
 * saved in Chinese, such as a rule-generated plan message). Free text the user or the AI
 * wrote in Chinese stays as it is.
 */
export const tv = (value: string) => (current === 'en' && value ? translateSaved(value) : value)
