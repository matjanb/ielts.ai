'use client'

import { useLanguage } from '@/lib/i18n/LanguageContext'

// Title of the free essay checker, in the visitor's language. The FAQ below it
// stays in English on purpose: it is written for search engines.
export function CheckerHeader() {
  const { t } = useLanguage()
  return (
    <header style={{ textAlign: 'center', marginBottom: 32 }}>
      <span style={{ display: 'inline-block', fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--accent)', background: 'var(--accent-soft)', padding: '4px 12px', borderRadius: 999, marginBottom: 16 }}>
        {t('checker.badge')}
      </span>
      <h1 style={{ fontSize: 'clamp(28px, 6vw, 44px)', fontWeight: 800, letterSpacing: '-0.035em', lineHeight: 1.08, margin: '0 0 14px' }}>
        {t('checker.title')}
      </h1>
      <p style={{ fontSize: 17, color: 'var(--text-2)', lineHeight: 1.55, margin: '0 auto', maxWidth: 560 }}>
        {t('checker.sub')}
      </p>
    </header>
  )
}
