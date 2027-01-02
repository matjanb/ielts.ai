'use client'

import { useLanguage } from '@/lib/i18n/LanguageContext'
import { formatClock } from '@/lib/mock/timing'
import { useDeadline } from '@/lib/mock/useDeadline'

/**
 * On the start screen of a test the student has already begun: go on, or start
 * again. While the time runs, the clock on this screen runs too (`startedAt`,
 * `total`), and `onExpire` tells the page when it is over. `startedAt` null
 * means the time ran out while they were away: the answers can be handed in.
 */
export function ResumeChoice({ answered, startedAt, total, busy, onExpire, onContinue, onRestart }: {
  answered: number
  startedAt: number | null
  total: number
  busy: boolean
  onExpire: () => void
  onContinue: () => void
  onRestart: () => void
}) {
  const { t } = useLanguage()
  const left = useDeadline(startedAt, total, onExpire)
  const running = startedAt != null
  const button = {
    width: '100%', padding: '13px', borderRadius: 'var(--radius-btn)', fontSize: 14, fontWeight: 700,
    cursor: busy ? 'not-allowed' : 'pointer', opacity: busy ? 0.6 : 1,
  } as const
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <p style={{ margin: '0 0 6px', fontSize: 14, lineHeight: 1.5, color: 'var(--text)', fontVariantNumeric: 'tabular-nums' }}>
        {running
          ? t('qnav.resumeNote', { n: String(answered), time: formatClock(left) })
          : t('qnav.expiredNote', { n: String(answered) })}
      </p>
      <button type="button" onClick={onContinue} disabled={busy} style={{ ...button, background: 'var(--accent)', color: 'var(--accent-fg)', border: 'none' }}>
        {t(running ? 'qnav.resume' : 'qnav.submitSaved')}
      </button>
      <button type="button" onClick={onRestart} disabled={busy} style={{ ...button, background: 'transparent', color: 'var(--text)', border: '1px solid var(--border-strong)' }}>
        {t('qnav.restart')}
      </button>
    </div>
  )
}
