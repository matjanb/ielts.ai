import { createClient } from '@/lib/supabase/client'
import { signInDown } from '@/lib/supabase/signInDown'

export async function signUp(email: string, password: string, fullName: string) {
  console.log('[auth] signUp — Supabase URL:', process.env.NEXT_PUBLIC_SUPABASE_URL ?? '(missing)')
  console.log('[auth] signUp — anon key present:', !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)

  const supabase = createClient()

  const origin =
    typeof window !== 'undefined'
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL

  // auth.signUp creates the user in auth.users.
  // The handle_new_user DB trigger automatically inserts a row in public.profiles.
  // No manual profile insert needed here.
  // emailRedirectTo sends the confirmation link back through our callback,
  // which exchanges the code and drops the user into the app.
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
      emailRedirectTo: `${origin}/auth/callback`,
    },
  })

  if (error) {
    console.error('[auth] signUp — auth error:', error)
  } else {
    console.log('[auth] signUp — auth success, user id:', data.user?.id)
    if (!data.session) {
      console.log('[auth] signUp — no session yet (email confirmation may be required)')
    }
  }

  return { data, error }
}

export async function signIn(email: string, password: string) {
  const supabase = createClient()
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  return { data, error }
}

export async function signInWithGoogle(mode?: 'signin' | 'signup') {
  const supabase = createClient()

  const origin =
    typeof window !== 'undefined'
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL

  const redirectTo = mode
    ? `${origin}/auth/callback?mode=${mode}`
    : `${origin}/auth/callback`

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo },
  })

  return { data, error }
}

export async function signOut() {
  const supabase = createClient()
  const { error } = await supabase.auth.signOut()
  return { error }
}

/** `user: null` means signed out. Throws when the sign-in service does not answer. */
export async function getUser() {
  const supabase = createClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  if (signInDown(error)) throw error
  return { user, error }
}

/** The signed-in account as this browser knows it, without asking the server. For keys of local data only, never for access. */
export async function getSessionUserId() {
  const { data: { session } } = await createClient().auth.getSession()
  return session?.user.id ?? null
}

export async function resendConfirmation(email: string) {
  const supabase = createClient()
  const { error } = await supabase.auth.resend({ type: 'signup', email })
  return { error }
}

/** Emails a link to /reset-password. The answer does not say whether the account exists. */
export async function resetPassword(email: string) {
  const supabase = createClient()
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  })
  return { error }
}

/** Spends the one-time key from the email and signs its owner in. */
export async function openRecoveryLink(tokenHash: string) {
  const supabase = createClient()
  const { error } = await supabase.auth.verifyOtp({ type: 'recovery', token_hash: tokenHash })
  return { error }
}

/**
 * For links from Supabase's standard email: the client trades ?code= for a
 * session when it starts and then removes it from the address. A code or an
 * error still there means that the link did not work. Someone else may be
 * signed in in this browser, and their password must stay as it is.
 */
export async function hasRecoverySession() {
  const supabase = createClient()
  const { data: { session } } = await supabase.auth.getSession()
  const left = new URLSearchParams(window.location.search)
  return !!session && !left.has('code') && !left.has('error') && !window.location.hash.includes('error')
}

/** Sets a new password and signs the account out everywhere else. */
export async function updatePassword(newPassword: string) {
  const supabase = createClient()
  const { error } = await supabase.auth.updateUser({ password: newPassword })
  if (!error) {
    const { error: othersError } = await supabase.auth.signOut({ scope: 'others' })
    if (othersError) console.error('[auth] sign out of other devices:', othersError.message)
  }
  return { error }
}

/** What to tell the user (a translation key) when a password request fails. */
export function passwordErrorKey(error: { code?: string; status?: number }): string {
  switch (error.code) {
    case 'same_password': return 'auth.errorSamePassword'
    case 'weak_password': return 'auth.errorEasyPassword'
    case 'otp_expired': return 'auth.resetExpiredBody'
    case 'reauthentication_needed':
    case 'session_not_found':
    case 'session_expired': return 'auth.errorSignInAgain'
    case 'email_address_invalid':
    case 'validation_failed': return 'auth.errorEmailInvalid'
  }
  return error.status === 429 ? 'auth.errorTooManyRequests' : 'auth.errorGeneric'
}
