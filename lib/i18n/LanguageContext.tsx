'use client'

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import enBase from '../../locales/en.json'

export type Language = 'en' | 'ru' | 'kz' | 'uz' | 'kg'

type Translations = Record<string, unknown>

// English is bundled synchronously so the very first paint already has real
// strings (never raw keys) and acts as the fallback for any missing key.
const EN = enBase as Translations

interface LanguageContextValue {
  language: Language
  setLanguage: (lang: Language) => void
  translations: Translations
  t: (key: string, params?: Record<string, string>) => string
}

const LanguageContext = createContext<LanguageContextValue | null>(null)

const STORAGE_KEY = 'ielts-ai-lang'
const SAVED_KEY = 'ielts-ai-lang-saved'
const DEFAULT_LANG: Language = 'en'

async function loadTranslations(lang: Language): Promise<Translations> {
  try {
    const mod = await import(`../../locales/${lang}.json`)
    return mod.default as Translations
  } catch {
    const mod = await import('../../locales/en.json')
    return mod.default as Translations
  }
}

function resolve(obj: Translations, key: string): string {
  const parts = key.split('.')
  let cur: unknown = obj
  for (const part of parts) {
    if (cur == null || typeof cur !== 'object') return key
    cur = (cur as Record<string, unknown>)[part]
  }
  return typeof cur === 'string' ? cur : key
}

/**
 * Copies the language chosen in this browser to the student's profile: the coach,
 * the emails and Telegram read it there. Most students choose it on the home page,
 * before they have an account, so the cabinet calls this too.
 */
export async function saveLanguage(userId: string) {
  const lang = localStorage.getItem(STORAGE_KEY)
  const saved = `${userId}:${lang}`
  if (!lang || localStorage.getItem(SAVED_KEY) === saved) return
  const { createClient } = await import('@/lib/supabase/client')
  const { error } = await createClient().from('profiles').update({ preferred_language: lang }).eq('id', userId)
  if (!error) localStorage.setItem(SAVED_KEY, saved)
}

const LANGS: Language[] = ['en', 'ru', 'kz', 'uz', 'kg']

/**
 * First visit, nothing chosen yet: go by the languages the browser asks for, in
 * the visitor's own order. A student from Almaty with a Russian phone sees
 * Russian from the first second, not English.
 */
function browserLanguage(): Language {
  const asked = navigator.languages?.length ? navigator.languages : [navigator.language ?? '']
  for (const tag of asked) {
    const code = tag.toLowerCase().split('-')[0]
    if (code === 'kk') return 'kz'
    if (code === 'ky') return 'kg'
    if (code === 'en' || code === 'ru' || code === 'uz') return code
  }
  return DEFAULT_LANG
}

/** The code a browser and a screen reader know: ours for Kazakh and Kyrgyz are the countries'. */
export const htmlLang = (language: Language): string => language === 'kz' ? 'kk' : language === 'kg' ? 'ky' : language

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(DEFAULT_LANG)
  const [translations, setTranslations] = useState<Translations>(EN)

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY) as Language | null
    const chosen = saved && LANGS.includes(saved) ? saved : null
    const initial = chosen ?? browserLanguage()
    // kept, so that the profile (coach, emails) later gets the same language as the screen
    if (!chosen) localStorage.setItem(STORAGE_KEY, initial)
    // syncing the persisted language choice on mount (localStorage is client-only)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLanguageState(initial)
    if (initial !== 'en') loadTranslations(initial).then(setTranslations)
  }, [])

  // Screen readers and the browser's own translation go by this.
  useEffect(() => {
    document.documentElement.lang = htmlLang(language)
  }, [language])

  function setLanguage(lang: Language) {
    setLanguageState(lang)
    localStorage.setItem(STORAGE_KEY, lang)
    if (lang === 'en') setTranslations(EN)
    else loadTranslations(lang).then(setTranslations)
    // Best-effort profile sync: server-side coach messages (evening digest,
    // later Telegram) have no access to localStorage, so the choice must live
    // in the profile too. Never blocks the UI switch.
    ;(async () => {
      try {
        const { createClient } = await import('@/lib/supabase/client')
        const { data } = await createClient().auth.getUser()
        if (data.user) await saveLanguage(data.user.id)
      } catch { /* signed out or offline — localStorage still has it */ }
    })()
  }

  function t(key: string, params?: Record<string, string>): string {
    let value = resolve(translations, key)
    // Fall back to English for any key missing in the active locale, so a
    // missing translation never leaks the raw key (e.g. "dashboard.vocabulary").
    if (value === key) value = resolve(EN, key)
    if (params) {
      value = Object.entries(params).reduce(
        (str, [k, v]) => str.replace(`{{${k}}}`, v),
        value
      )
    }
    return value
  }

  return (
    <LanguageContext.Provider value={{ language, setLanguage, translations, t }}>
      {children}
    </LanguageContext.Provider>
  )
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext)
  if (!ctx) throw new Error('useLanguage must be used inside LanguageProvider')
  return ctx
}

// Our codes for Kazakh and Kyrgyz are country codes; browsers and screen readers need the language ones.
export function htmlLang(language: string) {
  return language === 'kz' ? 'kk' : language === 'kg' ? 'ky' : language
}
