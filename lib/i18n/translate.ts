// Looking a text up by its key. Shared by the browser (LanguageContext) and the
// server (page titles), so that both fall back to English in the same way.

export type Translations = Record<string, unknown>

function resolve(obj: Translations, key: string): string {
  const parts = key.split('.')
  let cur: unknown = obj
  for (const part of parts) {
    if (cur == null || typeof cur !== 'object') return key
    cur = (cur as Record<string, unknown>)[part]
  }
  return typeof cur === 'string' ? cur : key
}

/**
 * The text for a key. A key missing in the language falls back to English, so a
 * missing translation never shows the raw key (e.g. "dashboard.vocabulary").
 */
export function translate(translations: Translations, english: Translations, key: string, params?: Record<string, string>): string {
  let value = resolve(translations, key)
  if (value === key) value = resolve(english, key)
  if (params) {
    value = Object.entries(params).reduce((str, [k, v]) => str.replace(`{{${k}}}`, v), value)
  }
  return value
}
