'use client'

import { Sk } from '@/components/ui/Skeleton'
import Link from 'next/link'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { Climb } from '@/components/landing/Doodles'

// Top of the overview: where you are and where you are going, on one band
// scale (the same scale as on the home page), and one "Start here" button.

/** A band as a plain number. Kept under its old name: the skill cards use it. */
export function Board({ text, label, dim }: { text: string; label: string; dim?: boolean; minCols?: number }) {
  return (
    <div aria-label={label ? `${label} ${text}` : undefined}
      style={{ fontSize: 34, fontWeight: 600, lineHeight: 1, letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums', color: dim ? 'var(--text-3)' : 'var(--text)' }}>
      {text}
    </div>
  )
}

const TOP = 9
const stat: React.CSSProperties = { fontSize: 'clamp(34px, 7vw, 46px)', fontWeight: 600, lineHeight: 1, letterSpacing: '-0.05em', fontVariantNumeric: 'tabular-nums' }
const cap: React.CSSProperties = { fontSize: 11.5, fontWeight: 600, letterSpacing: '.09em', textTransform: 'uppercase', color: 'var(--text-3)', marginBottom: 6 }
const pin = (left: string, color: string): React.CSSProperties => ({
  position: 'absolute', left, top: '50%', width: 20, height: 20, borderRadius: '50%', transform: 'translate(-50%, -50%)',
  background: 'var(--bg-elev)', border: `5px solid ${color}`, boxSizing: 'border-box',
})

/**
 * `startHref` is null while the plan for today is still on its way.
 * `complete` is false while some of the four skills have no score yet: the
 * number is then an average of a part, and the goal is not called reached.
 */
export function ScoreHero({ current, target, startHref, startLabel, complete = true }: { current: number | null; target: number; startHref: string | null; startLabel: string; complete?: boolean }) {
  const { t } = useLanguage()
  const has = current != null && current > 0
  // The scale starts at 4, or lower for someone who is below it
  const low = has ? Math.min(4, Math.floor(current)) : 4
  const at = (v: number) => `${Math.min(100, Math.max(0, ((v - low) / (TOP - low)) * 100))}%`
  const gap = has ? target - current : 0
  const marks = Array.from({ length: TOP - low + 1 }, (_, i) => low + i)

  return (
    <section className="card score-hero" style={{ padding: 'clamp(20px, 4vw, 32px)', marginBottom: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16 }}>
        <div>
          <div style={cap}>{t('dash.heroNow')}</div>
          <div style={{ ...stat, color: has ? 'var(--text)' : 'var(--text-3)' }}>{has ? current.toFixed(1) : '–'}</div>
        </div>
        {/* the climber of the home page, on the way from one number to the other */}
        <span className="ink cab-climb"><Climb /></span>
        <div style={{ textAlign: 'right' }}>
          <div style={cap}>{t('dash.heroGoal')}</div>
          <div style={{ ...stat, color: 'var(--accent)' }}>{target.toFixed(1)}</div>
        </div>
      </div>

      <div role="img" aria-label={`${t('dash.heroNow')} ${has ? current.toFixed(1) : '–'}, ${t('dash.heroGoal')} ${target.toFixed(1)}`} style={{ margin: '22px 10px 0' }}>
        <div style={{ position: 'relative', height: 20 }}>
          <div style={{ position: 'absolute', inset: '5px 0', borderRadius: 9, background: 'var(--bg-soft)' }} />
          {has && <div style={{ position: 'absolute', left: 0, top: 5, height: 10, width: at(current), borderRadius: 9, background: 'var(--accent)' }} />}
          {/* the way still to go, dashed */}
          {(!has || gap > 0) && (
            <div style={{
              position: 'absolute', top: 5, height: 10, left: has ? at(current) : 0, width: has ? `calc(${at(target)} - ${at(current)})` : at(target), opacity: has ? 1 : 0.5,
              background: 'repeating-linear-gradient(90deg, var(--hero-goal) 0 6px, transparent 6px 11px)',
            }} />
          )}
          {has && <div style={pin(at(current), 'var(--accent)')} />}
          <div style={pin(at(target), 'var(--hero-goal)')} />
        </div>
        <div style={{ position: 'relative', height: 18, marginTop: 6, fontSize: 12, fontWeight: 500, color: 'var(--text-3)', fontVariantNumeric: 'tabular-nums' }}>
          {marks.map(n => <span key={n} style={{ position: 'absolute', left: at(n), transform: 'translateX(-50%)' }}>{n}</span>)}
        </div>
      </div>

      <p style={{ margin: '12px 0 0', fontSize: 14.5, lineHeight: 1.5, color: 'var(--text-2)' }}>
        {!has ? t('dash.heroNone') : gap > 0 ? t('dash.heroLeft', { n: gap.toFixed(1) }) : complete ? t('dash.heroDone') : t('dash.heroPartial')}
      </p>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 14, marginTop: 22, paddingTop: 20, borderTop: '1px solid var(--border)' }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--text)' }}>{t('dash.startHere')}</div>
          <div style={{ fontSize: 14, color: 'var(--text-2)', marginTop: 2 }}>{startHref ? startLabel : <Sk w={180} style={{ marginTop: 6 }} />}</div>
        </div>
        {startHref ? <Link href={startHref} style={{ display: 'inline-flex', alignItems: 'center', minHeight: 48, padding: '0 26px', borderRadius: 'var(--radius-btn)', background: 'var(--accent)', color: 'var(--accent-fg)', fontWeight: 700, fontSize: 15 }}>
          {t('dash.startBtn')} →
        </Link> : <Sk w={124} h={48} r="var(--radius-btn)" />}
      </div>
    </section>
  )
}
