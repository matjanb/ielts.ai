import type { Language } from './LanguageContext'

// Chrome has no Kazakh, Uzbek or Kyrgyz month and day names: it prints "M05 21"
// or falls back to another language. So all names are ours. Days start on Sunday.
const MONTHS: Record<Language, string> = {
  en: 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec',
  ru: 'янв фев мар апр мая июн июл авг сен окт ноя дек',
  kz: 'қаң ақп нау сәу мам мау шіл там қыр қаз қар жел',
  uz: 'yan fev mar apr may iyn iyl avg sen okt noy dek',
  kg: 'янв фев мар апр май июн июл авг сен окт ноя дек',
}
const DAYS: Record<Language, string> = {
  en: 'Sun Mon Tue Wed Thu Fri Sat',
  ru: 'вс пн вт ср чт пт сб',
  kz: 'жс дс сс ср бс жм сб',
  uz: 'Ya Du Se Ch Pa Ju Sh',
  kg: 'жш дш шш шр бш жм иш',
}

/** "21 May" in the language chosen on the site; with `time`, "21 May, 14:05". */
export function formatDate(date: string | number | Date, lang: Language, time = false): string {
  const d = new Date(date)
  if (Number.isNaN(d.getTime())) return ''
  const day = `${d.getDate()} ${MONTHS[lang].split(' ')[d.getMonth()]}`
  return time ? `${day}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : day
}

/** Short day of the week: "Thu". */
export function formatWeekday(date: string | number | Date, lang: Language): string {
  return DAYS[lang].split(' ')[new Date(date).getDay()]
}

/** 75 -> "1 h 15 min", with the units in the chosen language. */
export function formatMinutes(mins: number, t: (key: string) => string): string {
  const h = Math.floor(mins / 60), m = mins % 60
  return [h > 0 && `${h} ${t('units.h')}`, (m > 0 || h === 0) && `${m} ${t('units.m')}`].filter(Boolean).join(' ')
}
