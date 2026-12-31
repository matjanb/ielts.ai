import { isAuthRetryableFetchError } from '@supabase/supabase-js'

/** The sign-in service failed or did not answer. That is not the same as being signed out. */
export function signInDown(error: unknown): boolean {
  if (!error) return false
  const status = (error as { status?: number }).status ?? 0
  return isAuthRetryableFetchError(error) || status >= 500 || status === 429
}
