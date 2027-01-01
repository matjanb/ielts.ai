// The texts of a language on the server: for pages that are rendered in the
// language of their address, and for their titles and descriptions.

import en from '@/locales/en.json'
import type { Language } from './paths'
import { translate, type Translations } from './translate'

const EN = en as Translations

export async function loadLocale(lang: Language): Promise<Translations> {
  if (lang === 'en') return EN
  return (await import(`@/locales/${lang}.json`)).default as Translations
}

/** `t` for a server component: the same keys and the same fallback to English as in the browser. */
export async function serverT(lang: Language) {
  const translations = await loadLocale(lang)
  return (key: string, params?: Record<string, string>) => translate(translations, EN, key, params)
}
