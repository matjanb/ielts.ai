import type { Language } from './LanguageContext'

// Our short codes are not the browser's: Kazakh is "kk" there, Kyrgyz is "ky".
const LOCALE: Record<Language, string> = { en: 'en-GB', ru: 'ru-RU', kz: 'kk-KZ', uz: 'uz-UZ', kg: 'ky-KG' }

/** Date in the language chosen on the site, not in the language of the browser. */
export function formatDate(date: string | number | Date, lang: Language, options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }): string {
  return new Intl.DateTimeFormat(LOCALE[lang], options).format(new Date(date))
}

/** 75 -> "1 h 15 min", with the units in the chosen language. */
export function formatMinutes(mins: number, t: (key: string) => string): string {
  const h = Math.floor(mins / 60), m = mins % 60
  return [h > 0 && `${h} ${t('units.h')}`, (m > 0 || h === 0) && `${m} ${t('units.m')}`].filter(Boolean).join(' ')
}
