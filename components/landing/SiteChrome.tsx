'use client'

// The header and footer shared by the public pages: home and /pricing.

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useLanguage, useLocalePath } from '@/lib/i18n/LanguageContext'
import { htmlLang, isLocalized, localePath, splitLocale } from '@/lib/i18n/paths'
import { LANGS, LanguageSwitcher } from '@/components/ui/LanguageSwitcher'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { DotMark, Wordmark } from '@/components/brand/DotMark'
import { savePendingPlan } from '@/lib/pendingPlan'
import './home.css'
import { hasSessionCookie } from '@/lib/utils/sessionCookie'
import { SUPPORT_MAIL } from '@/lib/support'

export const SCHOOLS_MAIL = 'mailto:schools@ielts.camp?subject=ielts.camp%20for%20schools'

/** Signed-in visitors keep their session here; their links lead to the dashboard. */
export function useSignedIn() {
  const [signedIn, setSignedIn] = useState(false)
  useEffect(() => {
    // A guest has no session cookie, so the sign-in code (64 KB) is not fetched
    // for them at all; with a cookie, the session itself is still checked.
    if (!hasSessionCookie()) return
    import('@/lib/supabase/client')
      .then(({ createClient }) => createClient().auth.getSession())
      .then(({ data }) => setSignedIn(!!data.session))
      .catch(() => {})
  }, [])
  return signedIn
}

function Logo() {
  const to = useLocalePath()
  return <Link className="hm-logo" href={to('/')} aria-label="ielts.camp"><DotMark size={27} /><Wordmark /></Link>
}

export function SiteHeader({ signedIn, page }: { signedIn: boolean; page?: 'pricing' }) {
  const { t } = useLanguage()
  // the home page and the prices have an address in every language
  const to = useLocalePath()
  const [open, setOpen] = useState(false)
  const nav = useRef<HTMLElement>(null), burger = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    nav.current?.querySelector('a')?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); burger.current?.focus() } }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  const account = signedIn ? ['/dashboard', 'nav.dashboard'] : ['/login', 'nav.login']
  return (
    <header className="hm-head">
      {/* first Tab stop: past the menu, straight to the page */}
      <a href="#main" className="skip-link" onClick={e => {
        e.preventDefault()
        const main = document.querySelector('main')
        if (main) { main.tabIndex = -1; main.style.outline = 'none'; main.focus() }
      }}>{t('nav.skip')}</a>
      <div className="hm-w">
        <Logo />
        <nav ref={nav} id="hm-nav" className={open ? 'open' : undefined} aria-label={t('land.nav.label')} onClick={e => { if ((e.target as HTMLElement).closest('a')) setOpen(false) }}>
          <Link href={to('/#parts')}>{t('land.nav.tasks')}</Link>
          <Link href={to('/#how')}>{t('home.navPlan')}</Link>
          <Link href={to('/#bro')}>{t('home.navBro')}</Link>
          <Link href={to('/pricing')} aria-current={page === 'pricing' ? 'page' : undefined}>{t('nav.pricing')}</Link>
          <Link className="only-menu" href={to('/essay-checker')}>{t('nav.essayChecker')}</Link>
          <a className="only-menu" href={SCHOOLS_MAIL}>{t('footer.navSchools')}</a>
          <Link className={signedIn ? 'only-menu' : undefined} href={account[0]}>{t(account[1])}</Link>
          {!signedIn && <Link className="only-menu" href="/signup" onClick={() => savePendingPlan(null)}>{t('plans.freeBtn')}</Link>}
        </nav>
        <div className="hm-tools"><LanguageSwitcher /><ThemeToggle /></div>
        <Link className="hm-btn s hm-start" href={signedIn ? '/dashboard' : '/signup'} onClick={() => savePendingPlan(null)}>{t(signedIn ? 'nav.dashboard' : 'plans.freeBtn')}</Link>
        <button ref={burger} type="button" className="hm-burger" aria-expanded={open} aria-controls="hm-nav" aria-label={t('home.menu')} onClick={() => setOpen(o => !o)}><i /><i /></button>
      </div>
    </header>
  )
}

export function SiteFooter() {
  const { t, language, setLanguage } = useLanguage()
  const to = useLocalePath()
  const { path } = splitLocale(usePathname())
  return (
    <footer className="hm-foot"><div className="hm-w">
      <ul>
        <li><Link href={to('/essay-checker')}>{t('nav.essayChecker')}</Link></li>
        <li><Link href={to('/pricing')}>{t('nav.pricing')}</Link></li>
        <li><a href={SCHOOLS_MAIL}>{t('footer.navSchools')}</a></li>
        <li><a href={SUPPORT_MAIL}>{t('footer.navContact')}</a></li>
        <li><Link href="/privacy">{t('footer.navPrivacy')}</Link></li>
        <li><Link href="/terms">{t('footer.navTerms')}</Link></li>
        <li><Link href="/refund">{t('footer.navRefund')}</Link></li>
      </ul>
      {/* The same page in the other languages, as plain links: a search engine
          follows links, not the buttons of the menu above. A press also keeps
          the choice, or the English page would send the reader straight back. */}
      {isLocalized(path) && (
        <ul aria-label={t('nav.language')}>
          {LANGS.map(l => (
            <li key={l.code}>
              <Link href={localePath(l.code, path)} lang={htmlLang(l.code)} hrefLang={htmlLang(l.code)} aria-current={l.code === language ? 'true' : undefined}
                onClick={e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); setLanguage(l.code) }}>{l.label}</Link>
            </li>
          ))}
        </ul>
      )}
      <div className="hm-leg"><Logo /><p>{t('land.foot')}</p></div>
    </div></footer>
  )
}

/** The same header and footer for pages with their own body: essay checker, terms. */
export function PublicHeader() {
  return <div className="hm" style={{ display: 'contents' }}><SiteHeader signedIn={useSignedIn()} /></div>
}
export function PublicFooter() {
  return <div className="hm hm-navy"><SiteFooter /></div>
}
