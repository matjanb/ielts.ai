'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { clearKeptEssay, hasKeptEssay } from '@/lib/utils/keptEssay'

/**
 * Offers the essay that was checked before sign-up. It moves into the account only
 * when the student presses the button: on a shared computer it must not go to a stranger.
 */
export function KeptEssayCard() {
  const { t } = useLanguage()
  const router = useRouter()
  const [waiting, setWaiting] = useState(false)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<'limit' | 'fail' | null>(null)

  useEffect(() => {
    if (!hasKeptEssay()) return
    let alive = true
    fetch('/api/checker/claim')
      .then(r => r.ok ? r.json() : null)
      .then(d => {
        if (!alive || !d) return // no answer: ask again on the next visit
        if (d.waiting > 0) setWaiting(true)
        else clearKeptEssay()
      })
      .catch(() => {})
    return () => { alive = false }
  }, [])

  async function open() {
    if (busy) return
    setBusy(true); setNote(null)
    try {
      const res = await fetch('/api/checker/claim', { method: 'POST' })
      if (res.status === 429) { setNote('limit'); return }
      if (!res.ok) { setNote('fail'); return }
      const { ids } = await res.json() as { ids: string[] }
      clearKeptEssay()
      // No ids: the essay was moved by an earlier press whose answer got lost, or in another tab.
      // It is in the account already, so the newest one is opened.
      router.push(`/dashboard/essay/${ids[0] ?? 'latest'}`)
    } catch {
      setNote('fail')
    } finally {
      setBusy(false)
    }
  }

  if (!waiting) return null

  return (
    <div className="card" style={{ marginBottom: 20, padding: 20, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16, borderColor: 'var(--accent)' }}>
      <div style={{ flex: '1 1 260px', minWidth: 0 }}>
        <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>{t('dash.keptEssayT')}</div>
        <p style={{ margin: '4px 0 0', fontSize: 13.5, lineHeight: 1.5, color: 'var(--text-2)' }}>{t('dash.keptEssayS')}</p>
        {note && (
          <p role="alert" style={{ margin: '8px 0 0', fontSize: 13, lineHeight: 1.5, color: 'var(--danger)' }}>
            {note === 'limit' ? t('dash.keptEssayLimit') : t('common.unavailable')}
            {/* A subscriber is not limited, so a plan does open the essay. */}
            {note === 'limit' && <>{' '}<Link href="/subscription" style={{ color: 'var(--accent)', fontWeight: 600 }}>{t('freeTier.usedCta')}</Link></>}
          </p>
        )}
      </div>
      <button type="button" onClick={open} disabled={busy} aria-busy={busy} className={busy ? 'is-wait' : undefined} style={{
        flexShrink: 0, padding: '11px 20px', borderRadius: 'var(--radius-btn)', border: 'none', cursor: busy ? 'default' : 'pointer',
        fontSize: 14, fontWeight: 700, background: 'var(--accent)', color: 'var(--accent-fg)',
      }}>
        {t('dash.keptEssayBtn')}
      </button>
    </div>
  )
}
