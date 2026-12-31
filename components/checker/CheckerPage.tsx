import { PublicFooter, PublicHeader } from '@/components/landing/SiteChrome'
import { CheckerHeader } from '@/components/checker/CheckerHeader'
import { EssayCheckerForm } from '@/components/checker/EssayCheckerForm'
import { htmlLang, localeUrl, type Language } from '@/lib/i18n/paths'
import { serverT } from '@/lib/i18n/server'
import { SITE_URL } from '@/lib/siteUrl'

// The free essay checker: public, no sign-in, the page people find in a search
// for "ielts essay checker". One page for every language: /essay-checker is
// English, /ru/essay-checker Russian, and so on. The title and the questions
// below the form come from the server in the language of the address, so a
// search engine reads them in that language.
export async function CheckerPage({ lang }: { lang: Language }) {
  const t = await serverT(lang)
  const faq = [1, 2, 3, 4].map(n => ({ q: t(`checker.faq${n}q`), a: t(`checker.faq${n}a`) }))
  const code = htmlLang(lang)

  // what a search engine may show under the link: the tool and its questions
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        name: t('checker.appName'),
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'Web',
        url: localeUrl(SITE_URL, lang, '/essay-checker'),
        inLanguage: code,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      },
      {
        '@type': 'FAQPage',
        inLanguage: code,
        mainEntity: faq.map(f => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
      },
    ],
  }

  return (
    <div style={{ minHeight: 'var(--full-h)', background: 'var(--bg)', color: 'var(--text)' }}>
      <PublicHeader />
      <main>
      <section style={{ maxWidth: 760, margin: '0 auto', padding: 'clamp(32px, 7vw, 64px) 20px 80px' }}>
        <CheckerHeader />

        <EssayCheckerForm />

        {/* Written for search engines as much as for readers. It comes from the
            server and does not follow the language menu, so it names its language. */}
        <section lang={code} style={{ marginTop: 56 }}>
          <h2 style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.02em', margin: '0 0 18px' }}>
            {t('checker.faqTitle')}
          </h2>
          <div style={{ display: 'grid', gap: 16 }}>
            {faq.map(f => (
              <div key={f.q}>
                <h3 style={{ fontSize: 15, fontWeight: 700, margin: '0 0 4px', color: 'var(--text)' }}>{f.q}</h3>
                <p style={{ fontSize: 14, color: 'var(--text-2)', lineHeight: 1.6, margin: 0 }}>{f.a}</p>
              </div>
            ))}
          </div>
        </section>
      </section>
      </main>
      <PublicFooter />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
    </div>
  )
}
