import type { ReactNode } from 'react'
import { PublicFooter, PublicHeader } from '@/components/landing/SiteChrome'
import { LegalSummary } from './LegalSummary'

interface Section { heading: string; body: ReactNode }

export function LegalPage({ title, updated, intro, sections, summary = false }: {
  title: string
  updated: string
  intro: string
  sections: Section[]
  /** The text in short, in the reader's language, above the legal text: payment and refund terms, or privacy. */
  summary?: boolean | 'privacy'
}) {
  return (
    <div style={{ minHeight: 'var(--full-h)', background: 'var(--bg)', color: 'var(--text)' }}>
      <PublicHeader />

      <main style={{ maxWidth: 760, margin: '0 auto', padding: '56px 24px 96px' }}>
      {summary && <LegalSummary kind={summary === 'privacy' ? 'privacy' : 'payment'} />}
      {/* the legal text is English in every interface language: readers and translators need to know */}
      <article lang="en">
        <h1 style={{ fontSize: 40, fontWeight: 700, letterSpacing: '-0.03em', margin: '0 0 8px' }}>{title}</h1>
        <p style={{ fontSize: 13, color: 'var(--text-3)', fontFamily: 'var(--font-mono)', margin: '0 0 28px' }}>
          Last updated {updated}
        </p>
        <p style={{ fontSize: 16, lineHeight: 1.7, color: 'var(--text-2)', margin: '0 0 40px' }}>{intro}</p>

        {sections.map((s, i) => (
          <section key={i} style={{ marginBottom: 32 }}>
            <h2 style={{ fontSize: 20, fontWeight: 600, letterSpacing: '-0.01em', margin: '0 0 12px', color: 'var(--text)' }}>
              {i + 1}. {s.heading}
            </h2>
            <div style={{ fontSize: 15, lineHeight: 1.7, color: 'var(--text-2)' }}>{s.body}</div>
          </section>
        ))}

        <div style={{ marginTop: 48, paddingTop: 24, borderTop: '1px solid var(--border)', fontSize: 14, color: 'var(--text-3)' }}>
          Questions? Email{' '}
          <a href="mailto:hello@ielts.camp" style={{ color: 'var(--accent)', textDecoration: 'none' }}>hello@ielts.camp</a>.
        </div>
      </article>
      </main>
      <PublicFooter />
    </div>
  )
}
