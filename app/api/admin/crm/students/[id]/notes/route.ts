import { NextRequest, NextResponse } from 'next/server'
import { getAdminUser, logAdminAction } from '@/lib/api/admin'
import { createAdminClient } from '@/lib/supabase/admin'
import { err, guarded } from '@/lib/api/helpers'

export const runtime = 'nodejs'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Add a private admin note to a student's card.
export const POST = guarded(async (request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const admin = await getAdminUser()
  if (!admin) return err('Forbidden', 403)

  const { id } = await params
  if (!UUID.test(id)) return err('Not found', 404)

  let body: { body?: unknown }
  try { body = await request.json() } catch { return err('Invalid request body', 400) }
  const text = typeof body.body === 'string' ? body.body.trim() : ''
  if (!text || text.length > 4000) return err('Note must be 1–4000 characters', 400)

  const db = createAdminClient()
  const { data, error } = await db.from('crm_notes')
    .insert({ user_id: id, author_id: admin.id, body: text })
    .select('id, body, created_at').single()
  if (error) {
    console.error('[admin/crm/notes]', error)
    return err('Failed to save note', 500)
  }
  await logAdminAction(admin.id, 'crm.note_add', id, { note_id: data.id })
  return NextResponse.json({ note: data })
})

// Delete one note: /api/admin/crm/students/<id>/notes?note=<noteId>
export const DELETE = guarded(async (request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const admin = await getAdminUser()
  if (!admin) return err('Forbidden', 403)

  const { id } = await params
  const noteId = request.nextUrl.searchParams.get('note') ?? ''
  if (!UUID.test(id) || !UUID.test(noteId)) return err('Not found', 404)

  const db = createAdminClient()
  const { error } = await db.from('crm_notes').delete().eq('id', noteId).eq('user_id', id)
  if (error) {
    console.error('[admin/crm/notes] delete', error)
    return err('Failed to delete note', 500)
  }
  await logAdminAction(admin.id, 'crm.note_delete', id, { note_id: noteId })
  return NextResponse.json({ ok: true })
})
