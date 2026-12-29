/* eslint-disable @typescript-eslint/no-explicit-any */
import { createClient } from '@/lib/supabase/client'
import { formatDate } from '@/lib/i18n/format'
import type { Language } from '@/lib/i18n/LanguageContext'

function db() {
  return createClient()
}

export interface NotifItem {
  id: string
  kind: 'writing' | 'speaking' | 'attempt' | 'streak' | 'coach'
  icon: string
  color: string
  /** The coach's own words, shown as they are. */
  text?: string
  /** Any other event: a text key, worded in the chosen language when it is shown. */
  msg?: { key: string; params?: Record<string, string> }
  /** ISO timestamp */
  time: string
  href?: string
}

type T = (key: string, params?: Record<string, string>) => string

/** ISO time as a short label in the chosen language: "2 min ago", "yesterday", "21 May". */
export function relativeTime(iso: string, t: T, lang: Language): string {
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60000)
  if (min < 1) return t('notif.now')
  if (min < 60) return t('notif.minAgo', { n: String(min) })
  const hr = Math.floor(min / 60)
  if (hr < 24) return t('notif.hourAgo', { n: String(hr) })
  const day = Math.floor(hr / 24)
  if (day === 1) return t('notif.yesterday')
  if (day < 7) return t('notif.dayAgo', { n: String(day) })
  return formatDate(iso, lang)
}

const STREAK_MILESTONES = new Set([3, 7, 14, 21, 30, 50, 75, 100])

/**
 * Build a unified notifications feed from the user's real activity.
 * Returns events sorted newest-first, capped at 12.
 */
export async function getNotifications(userId: string): Promise<NotifItem[]> {
  const supabase = db()

  const [writingRes, speakingRes, attemptsRes, sessionsRes, coachRes] = await Promise.all([
    supabase.from('writing_submissions')
      .select('id, task_type, band_score, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(5),
    supabase.from('speaking_submissions')
      .select('id, part, band_score, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(5),
    supabase.from('user_attempts')
      .select('id, band_score, total_score, completed_at')
      .eq('user_id', userId)
      .not('completed_at', 'is', null)
      .order('completed_at', { ascending: false })
      .limit(5),
    supabase.from('study_sessions')
      .select('created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(60),
    supabase.from('agent_messages')
      .select('id, content, sent_at')
      .eq('user_id', userId)
      .eq('channel', 'in-app')
      .order('sent_at', { ascending: false })
      .limit(3),
  ])

  const items: NotifItem[] = []

  // Coach digest notes (evening agent). Shown in full — they ARE the message,
  // not a pointer to something else.
  for (const m of (coachRes.data ?? [])) {
    items.push({
      id: `coach-${m.id}`,
      kind: 'coach',
      icon: 'compass',
      color: 'var(--accent)',
      text: m.content,
      time: m.sent_at,
    })
  }

  for (const w of (writingRes.data ?? [])) {
    const band = w.band_score != null ? Number(w.band_score).toFixed(1) : null
    items.push({
      id: `w-${w.id}`,
      kind: 'writing',
      icon: 'pencil',
      color: 'var(--warn)',
      msg: { key: band ? 'notif.writingGraded' : 'notif.writingSent', params: { n: w.task_type === '1' ? '1' : '2', band: band ?? '' } },
      time: w.created_at,
      href: '/dashboard/progress',
    })
  }

  for (const s of (speakingRes.data ?? [])) {
    const band = s.band_score != null ? Number(s.band_score).toFixed(1) : null
    items.push({
      id: `s-${s.id}`,
      kind: 'speaking',
      icon: 'mic',
      color: 'var(--danger)',
      // A full session has no part number.
      msg: { key: `notif.${s.part ? 'speaking' : 'speakingAll'}${band ? 'Graded' : 'Sent'}`, params: { n: String(s.part ?? ''), band: band ?? '' } },
      time: s.created_at,
      href: '/dashboard/speaking',
    })
  }

  for (const a of (attemptsRes.data ?? [])) {
    const band = a.band_score != null ? Number(a.band_score).toFixed(1) : null
    items.push({
      id: `a-${a.id}`,
      kind: 'attempt',
      icon: 'clipboard',
      color: 'var(--accent)',
      msg: { key: band ? 'notif.testDoneBand' : 'notif.testDone', params: { band: band ?? '' } },
      time: a.completed_at ?? '',
      href: '/dashboard/progress',
    })
  }

  // Streak milestone: compute current streak from study_sessions, push a notif if
  // the streak just reached a milestone (i.e. today's session exists and streak ∈ MILESTONES).
  const sessions = sessionsRes.data ?? []
  if (sessions.length > 0) {
    const today = new Date(); today.setHours(0, 0, 0, 0)
    const dayKey = (d: Date) => d.toDateString()
    const sessionDays = new Set<string>(sessions.map((s: any) => {
      const d = new Date(s.created_at); d.setHours(0, 0, 0, 0)
      return dayKey(d)
    }))
    let streak = 0
    const cur = new Date(today)
    while (sessionDays.has(dayKey(cur))) {
      streak++
      cur.setDate(cur.getDate() - 1)
    }
    if (streak > 0 && STREAK_MILESTONES.has(streak)) {
      // Use today's latest session time as the notification timestamp
      const latestToday = sessions.find((s: any) => {
        const d = new Date(s.created_at); d.setHours(0, 0, 0, 0)
        return dayKey(d) === dayKey(today)
      })
      items.push({
        id: `streak-${streak}-${today.toDateString()}`,
        kind: 'streak',
        icon: 'flame',
        color: 'var(--warn)',
        msg: { key: 'notif.streak', params: { n: String(streak) } },
        time: latestToday?.created_at ?? new Date().toISOString(),
        href: '/dashboard/progress',
      })
    }
  }

  return items
    .filter(n => !!n.time)
    .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
    .slice(0, 12)
}
