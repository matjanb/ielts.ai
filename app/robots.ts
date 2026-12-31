import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/siteUrl'

const base = SITE_URL

// Allow public pages; keep the app, admin and APIs out of the index.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/dashboard', '/admin', '/api/', '/onboarding', '/subscription'] },
    sitemap: `${base}/sitemap.xml`,
    host: base,
  }
}
