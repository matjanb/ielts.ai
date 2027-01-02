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
// Set only when the visitor picks a language in the menu. STORAGE_KEY alone may
// come from the browser's settings or from the address of a page they opened.
const PICKED_KEY = 'ielts-ai-lang-picked'
const DEFAULT_LANG: Language = 'en'

/** The texts of a language, or null when the file did not load (offline, a new release mid-visit). */
async function loadTranslations(lang: Language): Promise<Translations | null> {
  try {
    const mod = await import(`../../locales/${lang}.json`)
    return mod.default as Translations
  } catch {
    return null
  }
}

const stored = (key: string): Language | null => {
  const value = localStorage.getItem(key) as Language | null
  return value && LANGS.includes(value) ? value : null
}

/**
 * The language that is the visitor's own decision: the one picked in the menu,
 * or the one of a student's profile (this browser has copied it there, see
 * saveLanguage). An address does not change it: a student whose cabinet is in
 * Kazakh and who opens a link to /uz is taken to /kz, and the cabinet, the
 * coach and the emails stay Kazakh.
 */
function ownLanguage(): Language | null {
  const picked = stored(PICKED_KEY)
  if (picked) return picked
  // kept as "<user id>:<language>"
  const saved = localStorage.getItem(SAVED_KEY)?.split(':').pop() as Language | undefined
  return saved && LANGS.includes(saved) ? saved : null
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
  // the language whose texts are on the screen or on their way; null after a failed load
  const current = useRef<Language | null>(DEFAULT_LANG)

  const show = useCallback((lang: Language, ready?: Translations) => {
    if (current.current === lang) {
      // texts the server sent are always good to have, e.g. after a load that failed
      if (ready) setTranslations(ready)
      return
    }
    current.current = lang
    setLanguageState(lang)
    if (ready) setTranslations(ready)
    else if (lang === 'en') setTranslations(EN)
    else loadTranslations(lang).then(loaded => {
      // a slow answer must not replace a language chosen after it
      if (current.current !== lang) return
      if (loaded) setTranslations(loaded)
      // not loaded: the next page or the next press on the language tries again
      else current.current = null
    })
  }, [])

  // On every page: which language is this visitor's? Their own decision comes
  // first: picked in the menu, or the language of their profile. Without it, an
  // address that names a language (/ru, /kz/pricing) decides; elsewhere the
  // language kept in this browser, and on a first visit the one the browser asks for.
  useEffect(() => {
    const { lang: inAddress, path } = splitLocale(pathname)
    const kept = stored(STORAGE_KEY)
    const lang = ownLanguage() ?? (inAddress !== 'en' ? inAddress : kept ?? browserLanguage())
    // kept, so that the profile (coach, emails) later gets the same language as the screen
    if (lang !== kept) localStorage.setItem(STORAGE_KEY, lang)
    // the language is known only in the browser: the server cannot send it with the page
    // eslint-disable-next-line react-hooks/set-state-in-effect
    show(lang)
    // The home page and the prices have an address in every language: a visitor
    // who reads Russian is taken from /pricing to /ru/pricing, the page a search
    // engine knows as the Russian one; one whose own language is Kazakh and who
    // opens a link to /ru is taken to /kz.
    if (isLocalized(path) && lang !== inAddress) {
      router.replace(localePath(lang, path) + window.location.search + window.location.hash)
    }
  }, [pathname, router, show])

  // Screen readers and the browser's own translation go by this.
  useEffect(() => {
    document.documentElement.lang = htmlLang(language)
  }, [language])

  function setLanguage(lang: Language) {
    localStorage.setItem(STORAGE_KEY, lang)
    localStorage.setItem(PICKED_KEY, lang)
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
    // On a page with an address in every language, the choice changes the address.
    // Always, even to the address already open: that cancels a move to another
    // language still on its way. In place of the page, so Back leaves the site's
    // page and does not walk through the languages; the reader stays where they
    // were on the page.
    const { path } = splitLocale(pathname)
    if (isLocalized(path)) router.replace(localePath(lang, path) + window.location.search + window.location.hash, { scroll: false })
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

  // The pages after this one (sign-up, the cabinet) open in the same language.
  // Not for a visitor whose own language is another one (picked in the menu, or
  // the language of their profile): the provider above is taking them to this
  // page in theirs.
  useEffect(() => {
    const own = ownLanguage()
    if (own && own !== language) return
    localStorage.setItem(STORAGE_KEY, language)
    adopt?.(language, translations)
    document.documentElement.lang = htmlLang(language)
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
