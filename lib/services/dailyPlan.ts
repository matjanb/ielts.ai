import { createClient } from '@/lib/supabase/client'
import { getSubskillAccuracy } from '@/lib/services/tests'
import { getEntitlement } from '@/lib/services/entitlement'
import { buildDailyPlan, buildFreePlan, dailyPlanSummary, daysUntil, freeSkills, taskKeys, dayOfYear, type DailyTask, type DailySummary } from '@/lib/dailyPlan'

// Reads diagnostic_data (placement test) when present, falling back to
// onboarding_data + band history. Requires migrations 002 + 003 to be applied
// so the diagnostic_data table exists.
function db() {
  return createClient()
}

export interface DailyPlanContext {
  dailyMinutes: number
  bands: Record<string, number | undefined>
  weakHints: string[]
  /** Weakest question type per skill (only when there's enough answered data). */
  weakType: Partial<Record<'reading' | 'listening', string>>
  /** Days until the exam: exact when the student has set the date, else from the bucket. */
  daysToExam?: number
}

const HOURS_TO_MIN: Record<string, number> = {
  '30_min': 30, '1_hour': 60, '2_hours': 120, '3_plus_hours': 180,
}

/* Without an exam date from Settings there is only a coarse bucket. Map each bucket to a
 * representative day count so the plan can scale its urgency. */
const BUCKET_TO_DAYS: Record<string, number> = {
  within_1_month: 21, '1_3_months': 60, '3_6_months': 135,
}

/**
 * Daily-minute budget + weak-skill signals for the daily plan.
 * Minutes: diagnostic slider first (what the user set), then onboarding, else 60.
 * Weak skills: latest measured bands + the skills flagged in the diagnostic.
 */
export async function getDailyPlanContext(userId: string): Promise<DailyPlanContext> {
  const [diag, onb, hist, profile, readAcc, listenAcc] = await Promise.all([
    db().from('diagnostic_data').select('daily_study_time, weakest_skills, exam_date').eq('user_id', userId).maybeSingle(),
    db().from('onboarding_data').select('daily_hours, focus_skills, timeline').eq('user_id', userId).maybeSingle(),
    db().from('band_score_history').select('skill, score, recorded_at').eq('user_id', userId).order('recorded_at', { ascending: false }).limit(60),
    db().from('profiles').select('exam_date').eq('id', userId).maybeSingle(),
    getSubskillAccuracy(userId, 'reading'),
    getSubskillAccuracy(userId, 'listening'),
  ])

  // A plan made without these would look personal and be a guess.
  const failed = diag.error ?? onb.error ?? hist.error ?? profile.error
  if (failed) throw failed

  // Weakest question type per skill — only trust it once enough questions answered.
  const weakestType = (rows: { type: string; total: number; accuracy: number }[]) => {
    const eligible = rows.filter(r => r.total >= 4)
    return eligible.length ? eligible[0].type : undefined // getSubskillAccuracy is sorted weakest-first
  }
  const weakType: Partial<Record<'reading' | 'listening', string>> = {}
  const rt = weakestType(readAcc); if (rt) weakType.reading = rt
  const lt = weakestType(listenAcc); if (lt) weakType.listening = lt

  // Daily minutes
  let dailyMinutes = 60
  const diagMin = parseInt(String(diag.data?.daily_study_time ?? ''), 10)
  if (!Number.isNaN(diagMin) && diagMin > 0) dailyMinutes = diagMin
  else if (onb.data?.daily_hours && HOURS_TO_MIN[onb.data.daily_hours]) dailyMinutes = HOURS_TO_MIN[onb.data.daily_hours]
  dailyMinutes = Math.max(15, Math.min(180, dailyMinutes))

  // Latest band per skill
  const bands: Record<string, number | undefined> = {}
  for (const row of (hist.data ?? [])) {
    if (row.skill === 'overall') continue
    if (bands[row.skill] === undefined) bands[row.skill] = Number(row.score)
  }

  const weakHints: string[] = [
    ...(diag.data?.weakest_skills ?? []),
    ...(onb.data?.focus_skills ?? []),
  ]

  // The exam day from Settings, else approximate days from whichever bucket we have (diagnostic first,
  // then onboarding timeline). 'not_sure'/missing → undefined (relaxed pacing).
  const bucket = diag.data?.exam_date ?? onb.data?.timeline
  const daysToExam = daysUntil(profile.data?.exam_date) ?? (bucket ? BUCKET_TO_DAYS[bucket] : undefined)

  return { dailyMinutes, bands, weakHints, weakType, daysToExam }
}

/** Where today's marks are kept in this browser. The day is the student's own, not UTC's. */
export const dailyDoneKey = (userId: string, now = new Date()) =>
  `dailyplan:${userId}:${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

function marksAt(key: string): unknown[] {
  try {
    const marks: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(marks) ? marks : []
  } catch { return [] }
}

/** Which of `tasks` are marked. Marks are kept by task, not by place: the list changes with every new score. */
export function readDone(key: string, tasks: DailyTask[]): boolean[] {
  const marks = marksAt(key)
  return taskKeys(tasks).map(k => marks.includes(k))
}

/** A mark of a task that is off the list now stays: the task may come back today. */
export function saveDone(key: string, tasks: DailyTask[], done: boolean[]): void {
  const keys = taskKeys(tasks)
  const away = marksAt(key).filter(m => typeof m === 'string' && !keys.includes(m))
  try { localStorage.setItem(key, JSON.stringify([...away, ...keys.filter((_, i) => done[i])])) } catch { /* not kept */ }
}

export interface DailyPlanResult {
  tasks: DailyTask[]
  summary: DailySummary
  doneKey: string
}

/**
 * The single entry point both pages use to render "today" — same context, same
 * day-seed, same localStorage key, so the Overview and Study Plan always agree.
 */
export async function getDailyPlan(userId: string): Promise<DailyPlanResult> {
  const [ctx, ent] = await Promise.all([getDailyPlanContext(userId), getEntitlement()])
  if (!ent.subscribed) {
    return {
      tasks: buildFreePlan({ ...ctx, freeMockUsed: ent.freeMockUsed }),
      summary: { ...dailyPlanSummary(ctx), weakest: freeSkills(ctx.bands, ctx.weakHints) },
      doneKey: dailyDoneKey(userId),
    }
  }
  const tasks = buildDailyPlan({
    bands: ctx.bands,
    weakHints: ctx.weakHints,
    dailyMinutes: ctx.dailyMinutes,
    daySeed: dayOfYear(),
    weakType: ctx.weakType,
    daysToExam: ctx.daysToExam,
  })
  const summary = dailyPlanSummary({ bands: ctx.bands, weakHints: ctx.weakHints, daysToExam: ctx.daysToExam })
  return { tasks, summary, doneKey: dailyDoneKey(userId) }
}
