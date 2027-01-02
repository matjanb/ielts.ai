// What a student has done in a Reading or Listening test taken on its own (not
// in the mock), kept in the browser so that a page refresh or a closed tab does
// not cost them the answers. The mock keeps its sections the same way, see
// lib/mock/section.ts, whose storage this record uses. No imports here: the
// pages and the tests both read this file.

export interface TestProgress {
  startedAt: number
  attemptId: string | null
  answers: Record<string, string>
  /** Reading: the number of the passage; Listening: the index of the part. */
  part: number
  /** Listening: where the recording of a part had got to, in seconds. */
  audio: { part: number; at: number }
}

/**
 * The name the record is kept under. It carries the student's id: on a shared
 * computer the next student must not find someone else's answers, and deleting
 * an account removes every record that carries its id.
 */
export const progressId = (userId: string, testId: string) => `${userId}:${testId}`

/**
 * Whether the record in the browser is still the attempt this tab is taking.
 * The same test open in a second tab can have been started again there; this
 * tab then leaves that record alone.
 */
export const sameAttempt = (saved: Partial<TestProgress>, startedAt: number | null) =>
  startedAt != null && saved.startedAt === startedAt

/** After the time ran out, the answers can still be handed in for this long. */
const LATE_SECONDS = 60 * 60

export type FoundProgress =
  | { kind: 'none' }
  /** the time is still running: the test goes on with `left` seconds of the clock that began at `startedAt` */
  | { kind: 'resume'; startedAt: number; left: number; answered: number }
  /** the time ran out while the student was away, not long ago: hand in or start again */
  | { kind: 'expired'; answered: number }
  /** too old, or nothing in it: drop it and start fresh */
  | { kind: 'stale' }

/** What to do with a record found when the test opens. The clock never stopped: it is counted from the start. */
export function foundProgress(saved: Partial<TestProgress>, total: number, now: number): FoundProgress {
  if (!saved.startedAt) return { kind: 'none' }
  const passed = (now - saved.startedAt) / 1000
  if (passed < 0) return { kind: 'stale' }
  const answered = Object.values(saved.answers ?? {}).filter(Boolean).length
  if (passed < total) return { kind: 'resume', startedAt: saved.startedAt, left: Math.ceil(total - passed), answered }
  if (answered > 0 && passed < total + LATE_SECONDS) return { kind: 'expired', answered }
  return { kind: 'stale' }
}
