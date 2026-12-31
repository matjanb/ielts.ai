/**
 * True when this browser holds a sign-in cookie. It does not prove the session
 * is still good, only that there is one worth checking: a guest has none, so
 * pages for guests need not fetch the sign-in code at all.
 */
export function hasSessionCookie(): boolean {
  return /(^|;\s*)sb-[^=]*-auth-token/.test(document.cookie)
}
