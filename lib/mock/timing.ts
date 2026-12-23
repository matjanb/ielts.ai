// Exam timing rules for the mock. Pure functions, so they can be tested without
// a browser. Every clock is counted from a saved moment: a page refresh neither
// stops nor restarts it.

export const READING_SECONDS = 60 * 60
export const WRITING_SECONDS = 60 * 60
/** Time to check the answers once the last Listening recording is over. */
export const LISTENING_CHECK_SECONDS = 120
/** A page refresh takes a few seconds; within this the recording goes on from the same place. */
const REFRESH_GRACE_SECONDS = 15

export function secondsLeft(startedAt: number, total: number, now: number): number {
  return Math.max(0, Math.ceil(total - (now - startedAt) / 1000))
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Which recording is playing, where in it, and when that was last true. */
export interface AudioPosition { track: number; seconds: number; at: number }

/**
 * Where the recordings should be now. They play once and don't wait for a
 * student who left: time away moves them on, except for a short refresh.
 * `durations` may hold null for a length that is not known; such a track is
 * never skipped.
 */
export function resumeAudio(saved: AudioPosition, durations: (number | null)[], now: number):
  { ended: false; track: number; seconds: number } | { ended: true; endedAt: number } {
  const away = Math.max(0, (now - saved.at) / 1000)
  let { track, seconds } = saved
  if (away <= REFRESH_GRACE_SECONDS) return { ended: false, track, seconds }
  seconds += away
  while (track < durations.length) {
    const length = durations[track]
    if (length == null || seconds < length) return { ended: false, track, seconds: length == null ? saved.seconds : seconds }
    seconds -= length
    track += 1
  }
  return { ended: true, endedAt: now - seconds * 1000 }
}

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length
}

/**
 * The band of an answer too short for the examiner, or null when it should be
 * graded. IELTS rule: nothing written is band 0, twenty words or fewer is band 1.
 */
export function shortAnswerBand(words: number): 0 | 1 | null {
  if (words === 0) return 0
  return words <= 20 ? 1 : null
}

/** Task 2 counts twice as much as Task 1. */
export function writingSectionBand(task1: number, task2: number): number {
  return Math.round(((task1 + task2 * 2) / 3) * 2) / 2
}
