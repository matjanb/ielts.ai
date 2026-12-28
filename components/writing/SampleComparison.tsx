'use client'

import { useEffect, useState } from 'react'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import type { Language } from '@/lib/i18n/LanguageContext'
import { splitByQuotes } from '@/lib/utils/quotes'

interface Point {
  criterion: 'task' | 'coherence' | 'lexical' | 'grammar'
  low: string
  high: string
  note: Partial<Record<Language, string>>
}
interface Sample { low: string; high: string; points: Point[] }

const AMBER = 'var(--warn)', GREEN = 'var(--good)'
const CRITERION_KEY = { task: 'wtest.critTask', coherence: 'wtest.critCoherence', lexical: 'wtest.critLexical', grammar: 'wtest.critGrammar' } as const

function Badge({ n, color }: { n: number; color: string }) {
  return (
    <span aria-hidden style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 17, height: 17, borderRadius: 999, background: color, color: '#111', fontSize: 10.5, fontWeight: 800, lineHeight: 1, marginRight: 5, verticalAlign: '1px', flexShrink: 0 }}>{n}</span>
  )
}

function Answer({ text, quotes, band, color }: { text: string; quotes: string[]; band: string; color: string }) {
  const { t } = useLanguage()
  return (
    <section style={{ background: 'var(--bg-soft)', borderRadius: 10, padding: 16, borderTop: `3px solid ${color}`, minWidth: 0 }}>
      <h4 style={{ margin: '0 0 10px', fontSize: 13, fontWeight: 700, color }}>{t('samples.band', { band })}</h4>
      <div lang="en" style={{ color: 'var(--text-2)', fontSize: 13.5, lineHeight: 1.75, whiteSpace: 'pre-wrap', overflowWrap: 'break-word' }}>
        {splitByQuotes(text, quotes).map((p, i) => p.quote === undefined ? p.text : (
          <mark key={i} style={{ background: `color-mix(in srgb, ${color} 24%, transparent)`, color: 'var(--text)', borderRadius: 3, padding: '1px 3px', WebkitBoxDecorationBreak: 'clone', boxDecorationBreak: 'clone' }}>
            <Badge n={p.quote + 1} color={color} />{p.text}
          </mark>
        ))}
      </div>
    </section>
  )
}

/**
 * Two answers to the task the student has just written on, at 6.0 and at 7.5,
 * side by side (one under the other on a phone). Shows nothing when the task has
 * no samples.
 */
export function SampleComparison({ submissionId }: { submissionId: string }) {
  const { t, language } = useLanguage()
  const [sample, setSample] = useState<Sample | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let alive = true
    fetch(`/api/writing/samples?submission=${encodeURIComponent(submissionId)}`)
      .then(async res => {
        if (!res.ok) throw new Error(String(res.status))
        const data = await res.json()
        if (alive) { setSample(data.sample); setFailed(false) }
      })
      .catch(() => { if (alive) setFailed(true) })
    return () => { alive = false }
  }, [submissionId, attempt])

  if (failed) return (
    <p style={{ margin: 0, fontSize: 12.5, color: 'rgba(245,245,243,0.6)' }}>
      {t('samples.failed')}{' '}
      <button onClick={() => setAttempt(n => n + 1)} style={{ background: 'none', border: 'none', padding: 0, color: 'var(--text)', textDecoration: 'underline', cursor: 'pointer', fontSize: 'inherit' }}>{t('common.retry')}</button>
    </p>
  )
  if (!sample) return null

  return (
    <div style={{ color: 'var(--text)' }}>
      <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>{t('samples.title')}</h3>
      <p style={{ margin: '6px 0 14px', fontSize: 12.5, lineHeight: 1.55, color: 'rgba(245,245,243,0.7)' }}>{t('samples.sub')}</p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: 12 }}>
        <Answer text={sample.low} quotes={sample.points.map(p => p.low)} band="6.0" color={AMBER} />
        <Answer text={sample.high} quotes={sample.points.map(p => p.high)} band="7.5" color={GREEN} />
      </div>

      <h4 style={{ margin: '20px 0 10px', fontSize: 14, fontWeight: 700 }}>{t('samples.difference')}</h4>
      <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
        {sample.points.map((p, i) => (
          <li key={i} style={{ display: 'flex', gap: 6, background: 'var(--bg-soft)', borderRadius: 10, padding: 14 }}>
            <Badge n={i + 1} color="var(--text)" />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 3 }}>{t(CRITERION_KEY[p.criterion])}</div>
              <div style={{ fontSize: 13, lineHeight: 1.6, color: 'var(--text-2)' }}>{p.note[language] ?? p.note.en}</div>
            </div>
          </li>
        ))}
      </ol>
      <p style={{ margin: '12px 0 0', fontSize: 12, color: 'rgba(245,245,243,0.6)' }}>{t('samples.disclaimer')}</p>
    </div>
  )
}
