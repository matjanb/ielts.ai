// The languages of the site and the addresses of the pages that exist in each of
// them. English has no prefix (/pricing); the others carry theirs (/ru/pricing).
// No imports here: the server, the browser and the tests all read this file.

export type Language = 'en' | 'ru' | 'kz' | 'uz' | 'kg'

export const LANGS: Language[] = ['en', 'ru', 'kz', 'uz', 'kg']

/** Languages that stand in an address. People know /kz and /kg; search engines are told kk and ky. */
export const ADDRESS_LANGS = ['ru', 'kz', 'kg', 'uz'] as const
export type AddressLang = (typeof ADDRESS_LANGS)[number]

/**
 * Public pages that have an address in every language. The cabinet has one
 * address for all. Each page here needs its file in app/ru, app/kz, app/kg and
 * app/uz: a test checks that none is missing.
 */
export const LOCALIZED_PATHS = ['/', '/pricing', '/essay-checker']
const LOCALIZED = new Set(LOCALIZED_PATHS)

/** The code a browser, a screen reader and a search engine know: ours for Kazakh and Kyrgyz are the countries'. */
export const htmlLang = (language: Language): string => language === 'kz' ? 'kk' : language === 'kg' ? 'ky' : language

export const isLocalized = (path: string): boolean => LOCALIZED.has(path)

/** '/kz/pricing' is Kazakh '/pricing'; an address without a language is English. */
export function splitLocale(pathname: string): { lang: Language; path: string } {
  const found = /^\/(ru|kz|kg|uz)(\/.*)?$/.exec(pathname)
  if (!found) return { lang: 'en', path: pathname || '/' }
  return { lang: found[1] as Language, path: found[2] || '/' }
}

/**
 * The address of a page in a language: ('ru', '/pricing') is '/ru/pricing'.
 * A page with one address for all languages (/login) comes back unchanged.
 * A query or an anchor stays at the end: ('ru', '/#bro') is '/ru#bro'.
 */
export function localePath(lang: Language, path: string): string {
  const cut = path.search(/[?#]/)
  const page = cut < 0 ? path : path.slice(0, cut)
  const tail = cut < 0 ? '' : path.slice(cut)
  if (lang === 'en' || !LOCALIZED.has(page)) return path
  return `/${lang}${page === '/' ? '' : page}${tail}`
}

/** The full address of a page in a language; the home page has no slash at the end. */
export function localeUrl(site: string, lang: Language, path: string): string {
  const local = localePath(lang, path)
  return site + (local === '/' ? '' : local)
}

/** "This page in other languages", the list search engines read (hreflang). English is the one for everybody else. */
export function languageAlternates(site: string, path: string): Record<string, string> {
  const list: Record<string, string> = {}
  for (const lang of LANGS) list[htmlLang(lang)] = localeUrl(site, lang, path)
  list['x-default'] = localeUrl(site, 'en', path)
  return list
}
