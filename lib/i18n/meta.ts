// What a search engine and a link preview read about the public pages that exist
// in every language: the title, the description, the page's own address and the
// list of the same page in the other languages (hreflang).

import type { Metadata } from 'next'
import { SITE_URL } from '@/lib/siteUrl'
import { languageAlternates, localeUrl, type Language } from './paths'
import { serverT } from './server'

// the form Facebook, Telegram and others expect in og:locale
const OG_LOCALE: Record<Language, string> = { en: 'en_US', ru: 'ru_RU', kz: 'kk_KZ', kg: 'ky_KG', uz: 'uz_UZ' }

function addresses(lang: Language, path: string) {
  return { canonical: localeUrl(SITE_URL, lang, path), languages: languageAlternates(SITE_URL, path) }
}

function preview(lang: Language, path: string, title: string, description: string): Metadata['openGraph'] {
  return {
    title, description,
    url: localeUrl(SITE_URL, lang, path),
    type: 'website',
    siteName: 'ielts.camp',
    locale: OG_LOCALE[lang],
    // Named here: a page that sets its own preview does not inherit the picture.
    // The words on the picture are in the language of the page: the English one
    // lies next to the home page, the others in public/og.
    images: [{ url: lang === 'en' ? '/opengraph-image.png' : `/og/${lang}.png`, width: 1200, height: 630, type: 'image/png', alt: title }],
  }
}

export async function homeMetadata(lang: Language): Promise<Metadata> {
  const t = await serverT(lang)
  return {
    title: t('home.metaTitle'),
    description: t('home.metaDesc'),
    alternates: addresses(lang, '/'),
    openGraph: preview(lang, '/', t('home.ogTitle'), t('home.ogDesc')),
  }
}

export async function pricingMetadata(lang: Language): Promise<Metadata> {
  const t = await serverT(lang)
  const title = t('plans.metaTitle'), description = t('plans.metaDesc')
  return {
    title, description,
    alternates: addresses(lang, '/pricing'),
    openGraph: preview(lang, '/pricing', title, description),
  }
}

export async function checkerMetadata(lang: Language): Promise<Metadata> {
  const t = await serverT(lang)
  const title = t('checker.metaTitle'), short = t('checker.ogDesc')
  return {
    title,
    description: t('checker.metaDesc'),
    alternates: addresses(lang, '/essay-checker'),
    openGraph: preview(lang, '/essay-checker', title, short),
    twitter: { card: 'summary_large_image', title, description: short },
  }
}
