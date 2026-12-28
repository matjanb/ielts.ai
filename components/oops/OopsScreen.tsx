'use client'

import Link from 'next/link'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { DotMark } from '@/components/brand/DotMark'

// A friendly full-page message for a missing page or a crash, in the site's
// black, yellow and white, with the dotted 9 as the picture.
export function OopsScreen({ kind, onRetry }: { kind: 'error' | 'notFound'; onRetry?: () => void }) {
  const { t } = useLanguage()
  const btn: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: 50, padding: '0 26px', borderRadius: 'var(--radius)', fontWeight: 700, fontSize: 15 }
  return (
    <main className="page-in" style={{ minHeight: '100svh', display: 'grid', placeItems: 'center', padding: 24, background: 'var(--bg)', color: 'var(--text)' }}>
      <div style={{ textAlign: 'center', maxWidth: 460 }}>
        <div className="dm-host" style={{ display: 'inline-block', marginBottom: 28 }}><DotMark size={96} /></div>
        <h1 style={{ fontSize: 'clamp(28px, 6vw, 40px)', fontWeight: 800, letterSpacing: '-0.035em', lineHeight: 1.1, margin: '0 0 12px' }}>
          {kind === 'error' ? t('oops.errTitle') : t('oops.nfTitle')}
        </h1>
        <p style={{ color: 'var(--text-2)', fontSize: 16, margin: '0 0 28px' }}>{kind === 'error' ? t('oops.errSub') : t('oops.nfSub')}</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
          {onRetry && <button type="button" onClick={onRetry} style={{ ...btn, background: 'var(--accent)', color: 'var(--accent-fg)' }}>{t('oops.retry')}</button>}
          <Link href="/dashboard" style={{ ...btn, background: onRetry ? 'transparent' : 'var(--accent)', color: onRetry ? 'var(--text)' : 'var(--accent-fg)', boxShadow: onRetry ? 'inset 0 0 0 2px var(--border-strong)' : undefined }}>{t('oops.dash')}</Link>
          <Link href="/" style={{ ...btn, background: 'transparent', color: 'var(--text)', boxShadow: 'inset 0 0 0 2px var(--border-strong)' }}>{t('oops.home')}</Link>
        </div>
      </div>
    </main>
  )
}
