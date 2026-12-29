'use client'

import Link from 'next/link'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { GAMES, type GameId } from '@/lib/games/engine'
import { useAccess } from '@/components/games/useFreeRound'
import '@/components/games/games.css'

const LOOK: Record<GameId, { mark: string; d: string }> = {
  guess: { mark: 'g', d: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-5-5' },
  five: { mark: 'y', d: 'M4 4h16v16H4zM4 10h16M4 15h16M10 4v16M15 4v16' },
  spelling: { mark: 'b', d: 'M11 5L6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7' },
  synonyms: { mark: 'b', d: 'M4 8h15l-4-4M20 16H5l4 4' },
  error: { mark: 'r', d: 'M12 3l10 18H2zM12 10v5M12 18h.01' },
  verb: { mark: 'y', d: 'M4 17l4-10 4 10M5.5 13h5M15 7v10M15 12h2a2.5 2.5 0 0 1 0 5h-2' },
  'idiom-fill': { mark: 'g', d: 'M5 4h13v16H7a2 2 0 0 1-2-2zM9 4v7l2.5-2 2.5 2V4' },
  'idiom-choice': { mark: 'r', d: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01' },
}

export default function GamesPage() {
  const { t } = useLanguage()
  const { subscribed, canPlay } = useAccess()
  return (
    <div className="hub-page">
      <h1 style={{ fontSize: 32, margin: 0, color: 'var(--text)' }}>{t('games.title')}</h1>
      <p style={{ color: 'var(--text-2)', margin: '6px 0 0' }}>{t('games.sub')}</p>
      <div className="gm-grid">
        {GAMES.map(id => (
          <Link key={id} href={`/games/${id}`} className="card gm-card">
            {/* The marker colours are pale in both themes' own way, so the icon takes the text colour. */}
            <span className="gm-ico" style={{ background: `var(--mark-${LOOK[id].mark})`, color: 'var(--text)' }}>
              <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={LOOK[id].d} /></svg>
            </span>
            <h2 style={{ fontSize: 19, margin: 0 }}>{t(`games.${id}`)}</h2>
            <p>{t(`games.${id}-desc`)}</p>
            <div className="gm-go">
              <span>{t('games.play')} →</span>
              {subscribed === false && <span>{t(canPlay(id) ? 'games.freeLeft' : 'games.freeUsed')}</span>}
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
