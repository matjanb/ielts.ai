/**
 * Where to send the user after sign-in. Only a path on this site is allowed:
 * anything that a browser could read as another host (`//evil.com`,
 * `/\evil.com`, `/<tab>/evil.com`, `https://…`) falls back to /dashboard.
 */
export function safeNextPath(raw: string | null | undefined, fallback = '/dashboard'): string {
  if (!raw || raw.length > 512) return fallback
  // Browsers drop tabs and newlines inside URLs, so strip them before judging.
  const cleaned = raw.replace(/[\u0000-\u001f\u007f]/g, '')
  if (!cleaned.startsWith('/') || cleaned.startsWith('//') || cleaned.startsWith('/\\')) return fallback
  try {
    const base = 'https://ielts.invalid'
    const url = new URL(cleaned, base)
    if (url.origin !== base) return fallback
    // "/.//evil.com" turns into "//evil.com" only here.
    if (url.pathname.startsWith('//')) return fallback
    return url.pathname + url.search + url.hash
  } catch {
    return fallback
  }
}
