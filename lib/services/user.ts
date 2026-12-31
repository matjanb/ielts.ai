/* eslint-disable @typescript-eslint/no-explicit-any */
import { createClient } from '@/lib/supabase/client'
import type { OnboardingData, Profile } from '@/lib/types/database'

function db() {
  return createClient()
}

export async function getProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await db()
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle()
  if (error) throw error // "no profile" would look like a free account with empty settings
  return data as Profile | null
}

export async function updateProfile(userId: string, updates: Partial<Omit<Profile, 'id' | 'created_at'>>) {
  const { data, error } = await db()
    .from('profiles')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', userId)
    .select()
    .single()
  return { data: data as Profile | null, error }
}

export async function saveOnboardingData(userId: string, answers: Omit<OnboardingData, 'id' | 'user_id' | 'created_at'>) {
  const { data, error } = await db()
    .from('onboarding_data')
    .upsert({ user_id: userId, ...answers }, { onConflict: 'user_id' })
    .select()
    .single()
  return { data: data as OnboardingData | null, error }
}

export async function completeOnboarding(userId: string) {
  const { error } = await db()
    .from('profiles')
    .update({ onboarding_completed: true, updated_at: new Date().toISOString() })
    .eq('id', userId)
  return { error }
}

export async function getBandScoreHistory(userId: string) {
  const { data, error } = await db()
    .from('band_score_history')
    .select('*')
    .eq('user_id', userId)
    .order('recorded_at', { ascending: false })
    .limit(50)
  return { data, error }
}

export async function getRecentActivity(userId: string, limit = 5) {
  const supabase = db()
  const [writing, speaking] = await Promise.all([
    supabase
      .from('writing_submissions')
      .select('id, task_type, band_score, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit),
    supabase
      .from('speaking_submissions')
      .select('id, part, band_score, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit),
  ])

  return {
    writing: (writing.data ?? []) as any[],
    speaking: (speaking.data ?? []) as any[],
  }
}

export async function getStudyPlan(userId: string) {
  const { data, error } = await db()
    .from('study_plans')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle()
  // "No plan" would invite the student to make a new one over the old.
  if (error) throw error
  return data
}

/** Persist per-task completion map ("<week>:<dayIndex>" -> true). */
export async function updateStudyPlanProgress(userId: string, progress: Record<string, boolean>) {
  const { error } = await db()
    .from('study_plans')
    .update({ progress, updated_at: new Date().toISOString() })
    .eq('user_id', userId)
  return { error }
}

export async function getStudyStreak(userId: string): Promise<number> {
  const { data } = await db()
    .from('study_sessions')
    .select('created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(60)

  if (!data || data.length === 0) return 0

  let streak = 0
  const currentDate = new Date()
  currentDate.setHours(0, 0, 0, 0)

  const sessionDates = new Set(
    (data as any[]).map((s: any) => new Date(s.created_at).toDateString())
  )

  const checkDate = new Date(currentDate)
  while (sessionDates.has(checkDate.toDateString())) {
    streak++
    checkDate.setDate(checkDate.getDate() - 1)
  }

  return streak
}

/** The exam day from Settings, YYYY-MM-DD; null clears it. The daily plan, the study plan and Strategy count from it. */
export async function saveExamDate(userId: string, examDate: string | null) {
  const { error } = await db().from('profiles').update({ exam_date: examDate, updated_at: new Date().toISOString() }).eq('id', userId)
  return { error }
}
