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

export { safeNextPath } from './nextPath.ts'
