'use client'

import { useEffect, useState } from 'react'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { BroFace } from '@/components/bro/BroFace'
import { useBroCall } from '@/lib/bro/useBroCall'
import type { BroLang } from '@/lib/bro/words'

const button: React.CSSProperties = {
  padding: '14px 32px', borderRadius: 'var(--radius-btn)', border: 'none', cursor: 'pointer', fontSize: 16, fontWeight: 700,
  background: 'var(--accent)', color: 'var(--accent-fg)',
}

function Ready({ spicy, onSpicy, onStart }: { spicy: boolean; onSpicy: (on: boolean) => void; onStart: () => void }) {
  const { t } = useLanguage()
  const [free, setFree] = useState(false)
  useEffect(() => {
    fetch('/api/entitlement').then(r => r.ok ? r.json() : null).then(e => setFree(e?.subscribed === false)).catch(() => {})
  }, [])
  return (
    <div style={{ margin: 'auto', maxWidth: 440, width: '100%', textAlign: 'center' }}>
      <BroFace mood={spicy ? 'angry' : 'calm'} size={200} />
      <h1 style={{ fontSize: 32, fontWeight: 800, letterSpacing: '-0.03em', margin: '18px 0 10px' }}>{t('bro.title')}</h1>
      <p style={{ fontSize: 16, lineHeight: 1.55, color: 'var(--text-2)', margin: '0 0 24px' }}>{t('bro.intro')}</p>
      <label style={{ display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left', padding: '14px 16px', marginBottom: 20, borderRadius: 14, border: '1px solid var(--border)', background: 'var(--bg-elev)', cursor: 'pointer' }}>
        <input type="checkbox" checked={spicy} onChange={e => onSpicy(e.target.checked)} style={{ width: 20, height: 20, flexShrink: 0, accentColor: 'var(--danger)' }} />
        <span>
          <span style={{ display: 'block', fontSize: 15, fontWeight: 700 }}>{t('bro.spicy')}</span>
          <span style={{ fontSize: 13.5, color: 'var(--text-2)' }}>{t('bro.spicyNote')}</span>
        </span>
      </label>
      <button onClick={onStart} style={{ ...button, width: '100%' }}>{t('bro.start')}</button>
      <p style={{ fontSize: 13.5, color: 'var(--text-2)', margin: '12px 0 0' }}>{t('bro.micNote')}{free && ` ${t('bro.freeNote')}`}</p>
    </div>
  )
}

function Call({ lang, spicy, onAgain, onExit }: { lang: BroLang; spicy: boolean; onAgain: () => void; onExit: () => void }) {
  const { t } = useLanguage()
  const { phase, failure, mood, results, total, broText, yourText, hearing, audioRef, level } = useBroCall(lang, spicy)
  const over = phase === 'over' || failure !== null
  const score = results.filter(Boolean).length
  const caption = failure ? t(`bro.error.${failure}`)
    : phase === 'over' ? t('bro.score', { score: String(score), total: String(results.length) })
    : phase === 'you' ? t(hearing ? 'bro.hearing' : 'bro.yourTurn')
    : t(`bro.${phase}`)

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', width: '100%', maxWidth: 640, margin: '0 auto' }}>
      <audio ref={audioRef} autoPlay hidden />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, minHeight: 40 }}>
        {/* The round as an answer sheet: one circle per word. */}
        <div role="img" aria-label={t('bro.score', { score: String(score), total: String(results.length) })} style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {Array.from({ length: total }, (_, i) => {
            const color = results[i] === undefined ? 'var(--border-strong)' : results[i] ? 'var(--accent)' : 'var(--danger)'
            // right and wrong differ by the sign inside, not by colour alone
            return (
              <span key={i} style={{ width: 18, height: 18, borderRadius: '50%', border: `2px solid ${color}`, background: results[i] === undefined ? 'transparent' : color, display: 'grid', placeItems: 'center', transition: 'background .3s' }}>
                {results[i] !== undefined && (
                  <svg aria-hidden="true" width={10} height={10} viewBox="0 0 10 10" fill="none" stroke="var(--bg-elev)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d={results[i] ? 'M2 5.2l2.2 2.2L8 3' : 'M2.5 2.5l5 5M7.5 2.5l-5 5'} />
                  </svg>
                )}
              </span>
            )
          })}
        </div>
        {!over && (
          <button onClick={onExit} style={{ padding: '8px 16px', borderRadius: 10, border: '1px solid var(--border-strong)', background: 'transparent', color: 'var(--text)', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
            {t('bro.end')}
          </button>
        )}
      </div>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '16px 0' }}>
        <BroFace mood={failure ? 'sad' : mood} size={230} level={level} busy={phase === 'thinking' || phase === 'connecting'} />
        <p aria-live="polite" style={{ fontSize: over ? 20 : 15, fontWeight: 700, color: phase === 'you' ? 'var(--accent)' : 'var(--text-2)', margin: '20px 0 14px' }}>{caption}</p>
        <div style={{ minHeight: 120, width: '100%' }}>
          {yourText && <p style={{ fontSize: 15, color: 'var(--text-2)', margin: '0 0 8px' }}>{t('bro.you')}: {yourText}</p>}
          {broText && <p style={{ fontSize: 18, lineHeight: 1.5, margin: 0, overflowWrap: 'anywhere' }}>{broText}</p>}
        </div>
        {over && (
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: 20 }}>
            {failure !== 'limit' && <button onClick={onAgain} style={button}>{t('bro.again')}</button>}
            <button onClick={onExit} style={{ ...button, background: 'transparent', color: 'var(--text)', boxShadow: 'inset 0 0 0 1px var(--border-strong)' }}>{t('bro.exit')}</button>
          </div>
        )}
      </div>
    </div>
  )
}

export default function BroPage() {
  const { language } = useLanguage()
  // The app calls Kyrgyz "kg"; the voice code uses the language code "ky".
  const lang: BroLang = language === 'kg' ? 'ky' : language
  const [spicy, setSpicy] = useState(false)
  const [round, setRound] = useState(0)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100%', padding: 'clamp(16px, 4vw, 32px)' }}>
      {round === 0
        ? <Ready spicy={spicy} onSpicy={setSpicy} onStart={() => setRound(1)} />
        : <Call key={round} lang={lang} spicy={spicy} onAgain={() => setRound(r => r + 1)} onExit={() => setRound(0)} />}
    </div>
  )
}
