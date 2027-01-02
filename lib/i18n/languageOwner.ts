// Whose language is it? The rules for what this browser keeps about the
// language of the site and how that meets the language in a student's profile
// (the coach, the emails and Telegram read the profile). Pure functions, no
// imports that run: the browser and the tests both read this file.

import type { Language } from './paths'

// the same list as LANGS in ./paths; a test holds the two together
const KNOWN = ['en', 'ru', 'kz', 'uz', 'kg']

export const asLanguage = (value: string | null | undefined): Language | null =>
  value && KNOWN.includes(value) ? (value as Language) : null

/** What the browser keeps. */
export interface KeptLanguage {
  /** the language on the screen */
  shown: string | null
  /** set only when the visitor picks a language in the menu */
  picked: string | null
  /** "<user id>:<language>": this browser and that student's profile agreed on it */
  saved: string | null
}

/**
 * The language that is the visitor's own decision: the one picked in the menu,
 * or the one of the signed-in student's profile. An address does not change it:
 * a student whose cabinet is in Kazakh and who opens a link to /uz is taken to
 * /kz, and the cabinet, the coach and the emails stay Kazakh.
 */
export function ownLanguage(kept: Pick<KeptLanguage, 'picked' | 'saved'>): Language | null {
  return asLanguage(kept.picked) ?? asLanguage(kept.saved?.split(':').pop())
}

export type LanguageStep =
  | { do: 'nothing' }
  /** copy this language to the profile */
  | { do: 'write'; lang: Language }
  /** ask the profile first, then see `afterRead` */
  | { do: 'read' }
  /** the profile's language comes to this browser and onto the screen */
  | { do: 'adopt'; lang: Language }

/** The cabinet is open and the student is known: what to do about the language. */
export function syncPlan(userId: string, kept: KeptLanguage): LanguageStep {
  const shown = asLanguage(kept.shown)
  if (kept.saved?.startsWith(`${userId}:`)) {
    // This browser and this profile have agreed before. A difference now means
    // the student changed the language here.
    return !shown || kept.saved === `${userId}:${shown}` ? { do: 'nothing' } : { do: 'write', lang: shown }
  }
  // A browser that does not know this student: a new device, or one used by
  // another student before. A language picked in the menu here is the student's
  // decision, unless the record of someone else says the pick may be theirs.
  const picked = asLanguage(kept.picked)
  if (picked && !kept.saved) return { do: 'write', lang: picked }
  // Otherwise the language on the screen came from a link or from the browser's
  // settings, and must not overwrite what the student chose elsewhere.
  return { do: 'read' }
}

/** After asking the profile: its language wins; a profile without one takes the language on the screen. */
export function afterRead(profile: string | null | undefined, kept: KeptLanguage): LanguageStep {
  const theirs = asLanguage(profile)
  if (theirs) return { do: 'adopt', lang: theirs }
  const shown = asLanguage(kept.shown)
  return shown ? { do: 'write', lang: shown } : { do: 'nothing' }
}

export type KeptKey = 'shown' | 'picked' | 'saved'
const ALL: KeptKey[] = ['shown', 'picked', 'saved']

/**
 * What to forget when a student is no longer signed in, so that the next
 * person at this computer does not get that student's language as "their own"
 * (on the screen, in the addresses they are sent to, in a new account).
 * - 'SIGNED_OUT': the student signed out here or in another tab.
 * - 'NO_SESSION': nobody is signed in. If the browser still holds a student's
 *   record, the session ended some other way (it ran out, the cookies were
 *   cleared), and what was picked in the menu may be that student's too. A
 *   visitor who never signed in here keeps what they chose.
 * The student loses nothing: the language is in the profile and comes back at
 * the next sign-in.
 */
export function forgetOn(event: string, kept: Pick<KeptLanguage, 'saved'>): KeptKey[] {
  if (event === 'SIGNED_OUT') return ALL
  if (event === 'NO_SESSION') return kept.saved ? ALL : []
  return []
}
