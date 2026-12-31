import { isAuthRetryableFetchError } from '@supabase/supabase-js'

/** The sign-in service failed or did not answer. That is not the same as being signed out. */
export function signInDown(error: unknown): boolean {
  if (!error) return false
  const status = (error as { status?: number }).status ?? 0
  // AuthUnknownError: the answer could not be read, e.g. an error page of the network in between.
  return isAuthRetryableFetchError(error) || status >= 500 || status === 429 || (error as { name?: string }).name === 'AuthUnknownError'
}
