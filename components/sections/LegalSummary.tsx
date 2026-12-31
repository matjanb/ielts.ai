'use client'

import Link from 'next/link'
import { useLanguage, htmlLang } from '@/lib/i18n/LanguageContext'
import { SUPPORT_EMAIL } from '@/lib/support'

/**
 * Payment and refund terms, or the privacy policy, in a few lines, in the reader's language. The legal
 * texts are English in every language, and they are the ones that apply: the 7 days
 * and the refund rules are in the Refund Policy, not in the Terms, so both are linked.
 */
export function LegalSummary({ kind = 'payment' }: { kind?: 'payment' | 'privacy' }) {
  const { t, language } = useLanguage()
  const privacy = kind === 'privacy'
  const points = privacy
    ? [t('plans.priv1'), t('plans.priv2'), t('plans.priv3'), t('plans.priv6'), t('plans.priv4'), t('plans.priv5', { email: SUPPORT_EMAIL })]
    : [t('plans.sum1'), t('plans.sum2'), t('plans.sum3', { email: SUPPORT_EMAIL }), t('plans.sum4')]
  return (
    <aside lang={htmlLang(language)} aria-labelledby="legal-sum" className="card" style={{ margin: '0 0 36px', padding: '20px 22px' }}>
      <h2 id="legal-sum" style={{ margin: '0 0 12px', fontSize: 17, fontWeight: 650, letterSpacing: '-0.01em', color: 'var(--text)' }}>{t(privacy ? 'plans.privTitle' : 'plans.sumTitle')}</h2>
      <ul style={{ margin: 0, paddingLeft: 20, listStyle: 'disc', display: 'grid', gap: 8, fontSize: 15, lineHeight: 1.6, color: 'var(--text)' }}>
        {points.map((point, i) => <li key={i}>{point}</li>)}
      </ul>
      <p style={{ margin: '12px 0 0', fontSize: 13, color: 'var(--text-2)' }}>
        {privacy ? t('plans.privNote') : <>
          {t('plans.sumNote')}{' '}
          <Link href="/terms" style={{ color: 'var(--accent)' }}>{t('footer.terms')}</Link>,{' '}
          <Link href="/refund" style={{ color: 'var(--accent)' }}>{t('plans.sumRefund')}</Link>.
        </>}
      </p>
    </aside>
  )
}
