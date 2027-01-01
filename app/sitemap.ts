import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/siteUrl'
import { LANGS, languageAlternates, localeUrl } from '@/lib/i18n/paths'

const base = SITE_URL

// Public, indexable pages. The essay checker is high priority — it's the
// SEO lead-magnet we want ranking for "ielts essay checker" queries.
// No date is given for pages that change with every release: the build time
// would say "changed" each deploy. Legal pages carry the date printed on them.
type Entry = MetadataRoute.Sitemap[number]

// A page that has an address in every language: one line for each address, and
// with each the list of the others, so a search engine shows the reader's own.
const inEveryLanguage = (path: string, rest: Omit<Entry, 'url'>): Entry[] =>
  LANGS.map(lang => ({ url: localeUrl(base, lang, path), alternates: { languages: languageAlternates(base, path) }, ...rest }))

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...inEveryLanguage('/', { changeFrequency: 'weekly', priority: 1 }),
    ...inEveryLanguage('/essay-checker', { changeFrequency: 'weekly', priority: 0.9 }),
    ...inEveryLanguage('/pricing', { changeFrequency: 'monthly', priority: 0.8 }),
    { url: `${base}/signup`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${base}/login`, changeFrequency: 'monthly', priority: 0.3 },
    { url: `${base}/terms`, lastModified: '2026-06-02', changeFrequency: 'yearly', priority: 0.2 },
    { url: `${base}/privacy`, lastModified: '2026-06-02', changeFrequency: 'yearly', priority: 0.2 },
    { url: `${base}/refund`, lastModified: '2027-01-01', changeFrequency: 'yearly', priority: 0.2 },
  ]
}
