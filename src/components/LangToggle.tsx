import { Languages } from 'lucide-react'
import { useLang } from '../i18n'

/** Small 中文 / EN switch for screens shown before Settings is reachable (sign-in, onboarding). */
export default function LangToggle({ className = '' }: { className?: string }) {
  const [lang, setLang] = useLang()
  return <button onClick={() => setLang(lang === 'en' ? 'zh' : 'en')} aria-label={lang === 'en' ? '切换到中文' : 'Switch to English'} className={`flex h-9 items-center gap-1.5 rounded-full bg-white px-3 text-xs shadow-soft ${className}`}><Languages size={14} />{lang === 'en' ? '中文' : 'EN'}</button>
}
