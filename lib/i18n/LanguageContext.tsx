'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import enBase from '../../locales/en.json'
import { LANGS, htmlLang, isLocalized, localePath, splitLocale, type Language } from './paths'
import { translate, type Translations } from './translate'

export { htmlLang }
export type { Language }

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

/** Hands texts the server already sent to the provider above, so it does not fetch them again. */
const AdoptContext = createContext<((lang: Language, ready: Translations) => void) | null>(null)

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(DEFAULT_LANG)
  const [translations, setTranslations] = useState<Translations>(EN)
  const pathname = usePathname()
  const router = useRouter()
  // the language whose texts are on the screen or on their way
  const current = useRef<Language>(DEFAULT_LANG)

  const show = useCallback((lang: Language, ready?: Translations) => {
    if (current.current === lang) return
    current.current = lang
    setLanguageState(lang)
    if (ready) setTranslations(ready)
    else if (lang === 'en') setTranslations(EN)
    // a slow answer must not replace a language chosen after it
    else loadTranslations(lang).then(loaded => { if (current.current === lang) setTranslations(loaded) })
  }, [])

  // On every page: which language is this visitor's? An address that names one
  // (/ru, /kz/pricing) decides. Elsewhere it is the one chosen in this browser,
  // and on a first visit the one the browser asks for.
  useEffect(() => {
    const { lang: inAddress, path } = splitLocale(pathname)
    const saved = localStorage.getItem(STORAGE_KEY) as Language | null
    const chosen = saved && LANGS.includes(saved) ? saved : null
    const lang = inAddress !== 'en' ? inAddress : chosen ?? browserLanguage()
    // kept, so that the profile (coach, emails) later gets the same language as the screen
    if (lang !== chosen) localStorage.setItem(STORAGE_KEY, lang)
    show(lang)
    // The home page and the prices have an address in every language: a visitor
    // who reads Russian is taken from /pricing to /ru/pricing, the page a search
    // engine knows as the Russian one.
    if (inAddress === 'en' && lang !== 'en' && isLocalized(path)) {
      router.replace(localePath(lang, path) + window.location.search + window.location.hash)
    }
  }, [pathname, router, show])

  // Screen readers and the browser's own translation go by this.
  useEffect(() => {
    document.documentElement.lang = htmlLang(language)
  }, [language])

  function setLanguage(lang: Language) {
    localStorage.setItem(STORAGE_KEY, lang)
    show(lang)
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
    // On a page with an address in every language, the choice changes the address
    const { path } = splitLocale(pathname)
    const address = localePath(lang, path)
    if (isLocalized(path) && address !== pathname) router.push(address + window.location.search + window.location.hash)
  }

  const t = (key: string, params?: Record<string, string>) => translate(translations, EN, key, params)

  return (
    <LanguageContext.Provider value={{ language, setLanguage, translations, t }}>
      <AdoptContext.Provider value={show}>{children}</AdoptContext.Provider>
    </LanguageContext.Provider>
  )
}

/**
 * For a page whose address names its language (/ru, /kz/pricing). The server has
 * rendered it in that language and sent the texts along, so nothing is fetched
 * and no English shows first. Choosing another language goes to that address.
 */
export function AddressLanguage({ language, translations, children }: { language: Language; translations: Translations; children: ReactNode }) {
  const above = useContext(LanguageContext)
  const adopt = useContext(AdoptContext)
  if (!above) throw new Error('AddressLanguage must be used inside LanguageProvider')

  // the pages after this one (sign-up, the cabinet) open in the same language
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, language)
    adopt?.(language, translations)
  }, [adopt, language, translations])

  const t = (key: string, params?: Record<string, string>) => translate(translations, EN, key, params)

  return (
    <LanguageContext.Provider value={{ language, setLanguage: above.setLanguage, translations, t }}>
      {children}
    </LanguageContext.Provider>
  )
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext)
  if (!ctx) throw new Error('useLanguage must be used inside LanguageProvider')
  return ctx
}

/** Links to pages that have an address in every language: `to('/pricing')` is '/ru/pricing' for a Russian reader. */
export function useLocalePath(): (path: string) => string {
  const { language } = useLanguage()
  return (path: string) => localePath(language, path)
}
