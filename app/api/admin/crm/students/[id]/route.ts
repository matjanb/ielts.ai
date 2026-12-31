import { NextRequest, NextResponse } from 'next/server'
import { getAdminUser } from '@/lib/api/admin'
import { createAdminClient } from '@/lib/supabase/admin'
import { err, guarded } from '@/lib/api/helpers'

export const runtime = 'nodejs'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type TimelineItem = {
  at: string
  kind: 'test' | 'writing' | 'speaking' | 'coach' | 'payment' | 'signup'
  title: string
  detail?: string | null
  band?: number | null
}

// One student's card: their CRM row, notes, and a history timeline built from
// tests, essays, speaking, coach messages and payment events.
export const GET = guarded(async (_req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const admin = await getAdminUser()
  if (!admin) return err('Forbidden', 403)

  const { id } = await params
  if (!UUID.test(id)) return err('Not found', 404)

  const db = createAdminClient()
  const [row, attempts, writing, speaking, coach, funnel, notes] = await Promise.all([
    db.rpc('admin_crm_students', { p_user: id }),
    db.from('user_attempts').select('started_at, completed_at, band_score, total_score, tests(title, type)')
      .eq('user_id', id).order('started_at', { ascending: false }).limit(50),
    db.from('writing_submissions').select('created_at, task_type, band_score, word_count')
      .eq('user_id', id).order('created_at', { ascending: false }).limit(30),
    db.from('speaking_submissions').select('created_at, part, topic, band_score')
      .eq('user_id', id).order('created_at', { ascending: false }).limit(30),
    db.from('agent_messages').select('sent_at, signal_type, channel, content')
      .eq('user_id', id).order('sent_at', { ascending: false }).limit(30),
    db.from('funnel_events').select('created_at, event, metadata')
      .eq('user_id', id).in('event', ['paywall_viewed', 'checkout_started', 'purchase_completed'])
      .order('created_at', { ascending: false }).limit(30),
    db.from('crm_notes').select('id, body, created_at').eq('user_id', id).order('created_at', { ascending: false }),
  ])

  if (row.error) {
    console.error('[admin/crm/student]', row.error)
    return err('Failed to load student', 500)
  }
  const student = row.data?.[0]
  if (!student) return err('Not found', 404)

  const timeline: TimelineItem[] = [{ at: student.created_at, kind: 'signup', title: 'Зарегистрировался' }]

  for (const a of attempts.data ?? []) {
    const t = (Array.isArray(a.tests) ? a.tests[0] : a.tests) as { title?: string; type?: string } | null
    const skill = t?.type === 'listening' ? 'Listening' : t?.type === 'reading' ? 'Reading' : 'Тест'
    timeline.push({
      at: a.completed_at ?? a.started_at,
      kind: 'test',
      title: a.completed_at ? `${skill}: прошёл тест` : `${skill}: начал и бросил тест`,
      detail: t?.title ?? null,
      band: a.band_score,
    })
  }
  for (const w of writing.data ?? []) {
    timeline.push({ at: w.created_at, kind: 'writing', title: `Writing Task ${w.task_type}: сдал эссе`, detail: `${w.word_count} слов`, band: w.band_score })
  }
  for (const s of speaking.data ?? []) {
    timeline.push({ at: s.created_at, kind: 'speaking', title: s.part ? `Speaking Part ${s.part}` : 'Speaking: полный тест', detail: s.topic, band: s.band_score })
  }
  for (const m of coach.data ?? []) {
    timeline.push({ at: m.sent_at, kind: 'coach', title: m.channel === 'telegram' ? 'AI-коуч написал в Telegram' : 'AI-коуч написал на сайте', detail: m.content })
  }
  const PAY: Record<string, string> = {
    paywall_viewed: 'Увидел страницу оплаты',
    checkout_started: 'Начал оплату',
    purchase_completed: 'Оплатил подписку',
  }
  for (const f of funnel.data ?? []) {
    const plan = (f.metadata as { plan?: string } | null)?.plan
    timeline.push({ at: f.created_at, kind: 'payment', title: PAY[f.event] ?? f.event, detail: plan ? `тариф ${plan}` : null })
  }
  timeline.sort((x, y) => (x.at < y.at ? 1 : -1))

  return NextResponse.json({ student, notes: notes.data ?? [], timeline: timeline.slice(0, 120) })
})
