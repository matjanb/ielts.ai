import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { ADDRESS_LANGS, LOCALIZED_PATHS, languageAlternates, localePath, localeUrl, splitLocale } from '../lib/i18n/paths.ts'
import { translate } from '../lib/i18n/translate.ts'

const SITE = 'https://ielts.camp'

test('an address without a language is English', () => {
  assert.deepEqual(splitLocale('/'), { lang: 'en', path: '/' })
  assert.deepEqual(splitLocale('/pricing'), { lang: 'en', path: '/pricing' })
  assert.deepEqual(splitLocale('/login'), { lang: 'en', path: '/login' })
})

test('the language is the first part of the address', () => {
  assert.deepEqual(splitLocale('/ru'), { lang: 'ru', path: '/' })
  assert.deepEqual(splitLocale('/kz/pricing'), { lang: 'kz', path: '/pricing' })
  assert.deepEqual(splitLocale('/uz/'), { lang: 'uz', path: '/' })
})

test('a page whose name only starts like a language is not that language', () => {
  assert.deepEqual(splitLocale('/russia'), { lang: 'en', path: '/russia' })
  assert.deepEqual(splitLocale('/kgb/x'), { lang: 'en', path: '/kgb/x' })
  // /en and /kk are not addresses of ours
  assert.equal(splitLocale('/en').lang, 'en')
  assert.equal(splitLocale('/en').path, '/en')
  assert.equal(splitLocale('/kk').lang, 'en')
})

test('pages that exist in every language get the language in front', () => {
  assert.equal(localePath('ru', '/'), '/ru')
  assert.equal(localePath('kz', '/pricing'), '/kz/pricing')
  assert.equal(localePath('en', '/'), '/')
  assert.equal(localePath('en', '/pricing'), '/pricing')
  assert.equal(localePath('uz', '/essay-checker'), '/uz/essay-checker')
})

test('pages with one address for all languages stay as they are', () => {
  assert.equal(localePath('ru', '/login'), '/login')
  assert.equal(localePath('uz', '/terms'), '/terms')
  assert.equal(localePath('kg', '/dashboard'), '/dashboard')
})

test('an anchor or a query stays at the end of the address', () => {
  assert.equal(localePath('ru', '/#bro'), '/ru#bro')
  assert.equal(localePath('kg', '/pricing?plan=3'), '/kg/pricing?plan=3')
  assert.equal(localePath('en', '/#bro'), '/#bro')
})

test('there and back gives the same page', () => {
  for (const lang of ['ru', 'kz', 'kg', 'uz']) for (const path of LOCALIZED_PATHS) {
    assert.deepEqual(splitLocale(localePath(lang, path)), { lang, path })
  }
})

test('the home page has no slash at the end of its full address', () => {
  assert.equal(localeUrl(SITE, 'en', '/'), 'https://ielts.camp')
  assert.equal(localeUrl(SITE, 'ru', '/'), 'https://ielts.camp/ru')
  assert.equal(localeUrl(SITE, 'uz', '/pricing'), 'https://ielts.camp/uz/pricing')
})

test('search engines get kk and ky, and English for everybody else', () => {
  assert.deepEqual(languageAlternates(SITE, '/pricing'), {
    en: 'https://ielts.camp/pricing',
    ru: 'https://ielts.camp/ru/pricing',
    kk: 'https://ielts.camp/kz/pricing',
    uz: 'https://ielts.camp/uz/pricing',
    ky: 'https://ielts.camp/kg/pricing',
    'x-default': 'https://ielts.camp/pricing',
  })
})

test('a text missing in the language is shown in English, never as its key', () => {
  const en = { home: { a: 'Hello {{n}}', b: 'Only English' } }
  const ru = { home: { a: 'Привет {{n}}' } }
  assert.equal(translate(ru, en, 'home.a', { n: '2' }), 'Привет 2')
  assert.equal(translate(ru, en, 'home.b'), 'Only English')
  assert.equal(translate(ru, en, 'home.none'), 'home.none')
})

test('every page with language addresses has its file for each language', () => {
  for (const lang of ADDRESS_LANGS) {
    assert.ok(existsSync(new URL(`../app/${lang}/layout.tsx`, import.meta.url)), `app/${lang}/layout.tsx`)
    // the picture of a link preview, with its words in this language
    assert.ok(existsSync(new URL(`../public/og/${lang}.png`, import.meta.url)), `public/og/${lang}.png`)
    for (const path of LOCALIZED_PATHS) {
      const file = `app/${lang}${path === '/' ? '' : path}/page.tsx`
      assert.ok(existsSync(new URL(`../${file}`, import.meta.url)), file)
    }
  }
})
