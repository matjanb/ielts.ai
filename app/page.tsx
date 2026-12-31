import type { Metadata } from 'next'
import { Home } from '@/components/landing/Home'
import { TrackView } from '@/components/analytics/TrackView'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://ielts.camp'

export const metadata: Metadata = {
  title: 'IELTS practice tests with AI marking | ielts.camp',
  description: 'Take a full IELTS mock test at home: Listening, Reading, Writing and Speaking in the computer-based format. AI marks your essay and your spoken answer and builds a study plan.',
  alternates: { canonical: SITE_URL },
  openGraph: {
    title: 'ielts.camp: find out your IELTS band before the exam',
    description: 'Full mock tests at home. AI marks your essay and your speaking.',
    url: SITE_URL,
    type: 'website',
    siteName: 'ielts.camp',
  },
}

// What the site is, in the form search engines read
const JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'Organization', '@id': `${SITE_URL}/#org`, name: 'ielts.camp', url: SITE_URL, logo: `${SITE_URL}/icon.png`, email: 'support@ielts.camp' },
    { '@type': 'WebSite', '@id': `${SITE_URL}/#site`, name: 'ielts.camp', url: SITE_URL, publisher: { '@id': `${SITE_URL}/#org` }, inLanguage: ['en', 'ru', 'kk', 'ky', 'uz'] },
  ],
}

export default function LandingPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD).replace(/</g, '\\u003c') }} />
      <TrackView event="landing_viewed" />
      <Home />
    </>
  )
}
