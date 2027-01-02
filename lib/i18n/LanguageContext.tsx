'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import enBase from '../../locales/en.json'
import { htmlLang, isLocalized, localePath, splitLocale, type Language } from './paths'
import { afterRead, asLanguage, forgetOn, ownLanguage as ownLanguageOf, syncPlan, type KeptKey, type KeptLanguage, type LanguageStep } from './languageOwner'
import { hasSessionCookie } from '@/lib/utils/sessionCookie'
import { sameViewAgain } from '@/lib/analytics/viewOnce'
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

// A browser may refuse storage altogether (private windows of some browsers, a
// setting that blocks site data). The site then works without remembering the
// language; it used to fail with a bare error on every page.
const store = {
  get(key: string): string | null { try { return localStorage.getItem(key) } catch { return null } },
  set(key: string, value: string) { try { localStorage.setItem(key, value) } catch { /* not kept */ } },
  remove(key: string) { try { localStorage.removeItem(key) } catch { /* nothing to remove */ } },
}
const KEY_OF: Record<KeptKey, string> = { shown: STORAGE_KEY, picked: PICKED_KEY, saved: SAVED_KEY }

const keptLanguage = (): KeptLanguage => ({ shown: store.get(STORAGE_KEY), picked: store.get(PICKED_KEY), saved: store.get(SAVED_KEY) })

/** Forgets what a student who is no longer signed in left in this browser; the rule is forgetOn in ./languageOwner. */
function forget(event: string) {
  for (const what of forgetOn(event, keptLanguage())) store.remove(KEY_OF[what])
}

function signedIn(): boolean {
  // no answer (cookies refused): nothing is forgotten on a guess
  try { return hasSessionCookie() } catch { return true }
}

/**
 * The visitor's own language, see ownLanguage in ./languageOwner. Asked before
 * anything is put on the screen, so this is also where a language left by a
 * student who is gone is dropped: the very first page of the next visitor is
 * already theirs.
 */
function ownLanguage(): Language | null {
  if (!signedIn()) forget('NO_SESSION')
  return ownLanguageOf(keptLanguage())
}

// Every provider on the page shows the language: the cabinet has its own inside
// the one of the whole site, and a language that comes from the profile after
// the page is up (saveLanguage) must reach the one the student is looking at.
const screens = new Set<(lang: Language) => void>()
/** Counts the picks in the menu: a slow answer about the profile must not undo a pick made meanwhile. */
let picks = 0

/**
 * Brings the language of this browser and the language of the student's profile
 * together; the coach, the emails and Telegram read the profile. The cabinet
 * calls this when it opens. The rules are in ./languageOwner: a student who
 * changed the language here has the profile follow; on a browser that does not
 * know the student yet (a new device, a link in another language) the profile's
 * language comes here instead of being overwritten; a new account takes the
 * language on the screen, which most students chose on the home page.
 * `chosenNow`: the student has just picked the language in the menu.
 */
export async function saveLanguage(userId: string, chosenNow = false) {
  const kept = keptLanguage()
  const shown = asLanguage(kept.shown)
  let step: LanguageStep = chosenNow && shown ? { do: 'write', lang: shown } : syncPlan(userId, kept)
  if (step.do === 'nothing') return
  const before = picks
  // the student picked a language while this was waiting: that pick has its own call, which decides
  const overtaken = () => !chosenNow && picks !== before
  const { createClient } = await import('@/lib/supabase/client')
  const db = createClient()
  if (step.do === 'read') {
    const { data, error } = await db.from('profiles').select('preferred_language').eq('id', userId).maybeSingle()
    // no answer: asked again the next time the cabinet opens, and nothing is written meanwhile
    if (error || !data) return
    step = afterRead(data.preferred_language, kept)
  }
  if (overtaken()) return
  if (step.do === 'adopt') {
    store.set(STORAGE_KEY, step.lang)
    store.set(SAVED_KEY, `${userId}:${step.lang}`)
    // a pick left by whoever used this browser before is not this student's
    if (kept.picked && kept.picked !== step.lang) store.remove(PICKED_KEY)
    for (const show of screens) show(step.lang)
  } else if (step.do === 'write') {
    const { error } = await db.from('profiles').update({ preferred_language: step.lang }).eq('id', userId)
    if (!error) store.set(SAVED_KEY, `${userId}:${step.lang}`)
  }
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
    // the page is about to be built anew in this language: for the counters it is the same view
    sameViewAgain(splitLocale(window.location.pathname).path)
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
    // asked first: it also drops what a student who is gone left behind
    const own = ownLanguage()
    const kept = asLanguage(store.get(STORAGE_KEY))
    const lang = own ?? (inAddress !== 'en' ? inAddress : kept ?? browserLanguage())
    // kept, so that the profile (coach, emails) later gets the same language as the screen
    if (lang !== kept) store.set(STORAGE_KEY, lang)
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

  // The language of a profile can come to this browser after the page is up (saveLanguage).
  useEffect(() => {
    screens.add(show)
    return () => { screens.delete(show) }
  }, [show])

  // A student's language must not stay behind for the next person at this
  // computer: it is forgotten at sign-out, in this tab or another one. A guest
  // has nothing to sign out of, and does not fetch the sign-in code for this.
  useEffect(() => {
    if (!signedIn()) return
    let stop: (() => void) | undefined
    let gone = false
    import('@/lib/supabase/client').then(({ createClient }) => {
      if (gone) return
      const { data } = createClient().auth.onAuthStateChange((event, session) => {
        forget(event === 'INITIAL_SESSION' && !session ? 'NO_SESSION' : event)
      })
      stop = () => data.subscription.unsubscribe()
    }).catch(() => { /* offline: the check before each page still runs */ })
    return () => { gone = true; stop?.() }
  }, [])

  // Screen readers and the browser's own translation go by this.
  useEffect(() => {
    document.documentElement.lang = htmlLang(language)
  }, [language])

  function setLanguage(lang: Language) {
    picks++
    store.set(STORAGE_KEY, lang)
    store.set(PICKED_KEY, lang)
    show(lang)
    // Best-effort profile sync: server-side coach messages (evening digest,
    // later Telegram) have no access to localStorage, so the choice must live
    // in the profile too. Never blocks the UI switch.
    ;(async () => {
      try {
        const { createClient } = await import('@/lib/supabase/client')
        const { data } = await createClient().auth.getUser()
        if (data.user) await saveLanguage(data.user.id, true)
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
    store.set(STORAGE_KEY, language)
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
