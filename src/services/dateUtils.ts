import { locale, t } from '../i18n'
export function localDateString(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function localDateTimeString(date = new Date()) {
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  const seconds = String(date.getSeconds()).padStart(2, '0')
  return `${localDateString(date)}T${hours}:${minutes}:${seconds}`
}

export function localWeekday(date: Date) {
  return new Intl.DateTimeFormat(locale(), { weekday: 'short' }).format(date)
}

export function formatLocalDate(date = new Date(), options: Intl.DateTimeFormatOptions = {}) {
  return new Intl.DateTimeFormat(locale(), options).format(date)
}

export function parseLocalDate(date: string) {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function greetingForHour(hour = new Date().getHours()) {
  if (hour < 6) return t('夜深了')
  if (hour < 11) return t('早上好')
  if (hour < 13) return t('中午好')
  if (hour < 18) return t('下午好')
  return t('晚上好')
}

export function startOfLocalMonth(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

export function addLocalMonths(date: Date, months: number) {
  return new Date(date.getFullYear(), date.getMonth() + months, 1)
}
