'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { usePathname } from 'next/navigation'
import { useLanguage } from '@/lib/i18n/LanguageContext'

// The New Year look: a garland along the top of the window, a Santa hat on the
// 9 of the logo, falling snow and a button that turns the snow off. It switches
// itself on from 15 December to 14 January and needs no one to remove it.

const KEY = 'ielts-snow'
const EVENT = 'ielts-snow-change'

/** True from 15 December to 14 January, by the visitor's own calendar. */
export function inSeason(now = new Date()): boolean {
  const m = now.getMonth(), d = now.getDate()
  return (m === 11 && d >= 15) || (m === 0 && d <= 14)
}

// While a test is running the page must look like the exam: no snow, no garland.
const QUIET = /^\/(reading|listening|writing)\/[^/]+|^\/mock-tests\/run|^\/dashboard\/speaking|^\/admin/
// ...but a results page is no longer the test
const isQuiet = (path: string | null) => !!path && QUIET.test(path) && !/\/results$/.test(path)

const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb)
  window.addEventListener('storage', cb)
  return () => { window.removeEventListener(EVENT, cb); window.removeEventListener('storage', cb) }
}
// The server does not know the visitor's date, so the season starts on the client
const useSeason = () => useSyncExternalStore(subscribe, () => inSeason(), () => false)
const useSnowOn = () => useSyncExternalStore(subscribe, () => { try { return localStorage.getItem(KEY) !== 'off' } catch { return true } }, () => true)

const FLAKES = 34

/** Mounted once in the root layout: marks <html> for the hat and draws garland and snow. */
export function FestiveLayer() {
  const season = useSeason(), snow = useSnowOn()
  const quiet = isQuiet(usePathname())

  // "festive" puts the hat on the logo and lets the side menu draw its piece of the garland
  useEffect(() => {
    const root = document.documentElement.classList
    root.toggle('festive', season && !quiet)
    return () => root.remove('festive')
  }, [season, quiet])

  if (!season || quiet) return null
  return (
    <div aria-hidden="true">
      <div className="garland" />
      {snow && (
        <div className="snow">
          {Array.from({ length: FLAKES }, (_, i) => (
            <i key={i} style={{
              left: `${(i * 37 + 11) % 100}%`,
              ['--s' as string]: `${3 + (i * 7) % 5}px`,
              ['--t' as string]: `${9 + (i * 5) % 9}s`,
              ['--d' as string]: `${-((i * 13) % 17)}s`,
              ['--x' as string]: `${((i * 29) % 60) - 30}px`,
              opacity: 0.45 + ((i * 11) % 5) / 10,
            }} />
          ))}
        </div>
      )}
    </div>
  )
}

/** The snowflake button beside the theme button. Shows only in the season. */
export function SnowToggle({ size = 32, icon = 14 }: { size?: number; icon?: number }) {
  const season = useSeason(), on = useSnowOn()
  const quiet = isQuiet(usePathname())
  const { t } = useLanguage()
  if (!season || quiet) return null
  const flip = () => {
    try { localStorage.setItem(KEY, on ? 'off' : 'on') } catch { /* private mode: the button just does nothing */ }
    window.dispatchEvent(new Event(EVENT))
  }
  return (
    <button type="button" className="snow-btn" onClick={flip} aria-pressed={on} aria-label={t('common.snow')} title={t('common.snow')}
      style={{ width: size, height: size, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
      <svg width={icon} height={icon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17M9.5 3.5 12 6l2.5-2.5M9.5 20.5 12 18l2.5 2.5M3.2 10.4l3.4-.9-.9-3.4M20.8 13.6l-3.4.9.9 3.4M20.8 10.4l-3.4-.9.9-3.4M3.2 13.6l3.4.9-.9 3.4" />
      </svg>
    </button>
  )
}
