import type { MetadataRoute } from 'next'

const base = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://ielts.camp'

// Public, indexable pages. The essay checker is high priority — it's the
// SEO lead-magnet we want ranking for "ielts essay checker" queries.
// No date is given for pages that change with every release: the build time
// would say "changed" each deploy. Legal pages carry the date printed on them.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: base, changeFrequency: 'weekly', priority: 1 },
    { url: `${base}/essay-checker`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${base}/pricing`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${base}/signup`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${base}/login`, changeFrequency: 'monthly', priority: 0.3 },
    { url: `${base}/terms`, lastModified: '2026-05-29', changeFrequency: 'yearly', priority: 0.2 },
    { url: `${base}/privacy`, lastModified: '2026-06-02', changeFrequency: 'yearly', priority: 0.2 },
    { url: `${base}/refund`, lastModified: '2026-12-21', changeFrequency: 'yearly', priority: 0.2 },
  ]
}
