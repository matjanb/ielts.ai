'use client'

import Link from 'next/link'
import { useLanguage, htmlLang } from '@/lib/i18n/LanguageContext'
import { SUPPORT_EMAIL } from '@/lib/support'

/**
 * Payment and refund terms in a few lines, in the reader's language. The legal
 * texts are English in every language, and they are the ones that apply: the 7 days
 * and the refund rules are in the Refund Policy, not in the Terms, so both are linked.
 */
export function LegalSummary() {
  const { t, language } = useLanguage()
  return (
    <aside lang={htmlLang(language)} aria-labelledby="legal-sum" className="card" style={{ margin: '0 0 36px', padding: '20px 22px' }}>
      <h2 id="legal-sum" style={{ margin: '0 0 12px', fontSize: 17, fontWeight: 650, letterSpacing: '-0.01em', color: 'var(--text)' }}>{t('plans.sumTitle')}</h2>
      <ul style={{ margin: 0, paddingLeft: 20, listStyle: 'disc', display: 'grid', gap: 8, fontSize: 15, lineHeight: 1.6, color: 'var(--text)' }}>
        <li>{t('plans.sum1')}</li>
        <li>{t('plans.sum2')}</li>
        <li>{t('plans.sum3', { email: SUPPORT_EMAIL })}</li>
        <li>{t('plans.sum4')}</li>
      </ul>
      <p style={{ margin: '12px 0 0', fontSize: 13, color: 'var(--text-2)' }}>
        {t('plans.sumNote')}{' '}
        <Link href="/terms" style={{ color: 'var(--accent)' }}>{t('footer.terms')}</Link>,{' '}
        <Link href="/refund" style={{ color: 'var(--accent)' }}>{t('plans.sumRefund')}</Link>.
      </p>
    </aside>
  )
}
