import { createHash, timingSafeEqual } from 'node:crypto'

/**
 * Compare a secret from a request header with the expected one in constant
 * time, so the response time does not leak how many characters matched.
 * Missing or empty expected secret always fails (fail-closed).
 */
export function secretMatches(received: string | null | undefined, expected: string | undefined): boolean {
  if (!expected || !received) return false
  // Hash both sides so the buffers always have the same length.
  const a = createHash('sha256').update(received).digest()
  const b = createHash('sha256').update(expected).digest()
  return timingSafeEqual(a, b)
}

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
    return url.pathname + url.search + url.hash
  } catch {
    return fallback
  }
}
