import { Home } from '@/components/landing/Home'
import { TrackView } from '@/components/analytics/TrackView'
import { SITE_URL } from '@/lib/siteUrl'

// What the site is, in the form search engines read
const JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'Organization', '@id': `${SITE_URL}/#org`, name: 'ielts.camp', url: SITE_URL, logo: `${SITE_URL}/icon.png`, email: 'support@ielts.camp' },
    { '@type': 'WebSite', '@id': `${SITE_URL}/#site`, name: 'ielts.camp', url: SITE_URL, publisher: { '@id': `${SITE_URL}/#org` }, inLanguage: ['en', 'ru', 'kk', 'ky', 'uz'] },
  ],
}

/** The home page as every one of its addresses shows it: /, /ru, /kz, /kg, /uz. */
export function HomeEntry() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD).replace(/</g, '\\u003c') }} />
      <TrackView event="landing_viewed" />
      <Home />
    </>
  )
}
