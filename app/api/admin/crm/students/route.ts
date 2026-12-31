import { NextResponse } from 'next/server'
import { getAdminUser } from '@/lib/api/admin'
import { createAdminClient } from '@/lib/supabase/admin'
import { err, guarded } from '@/lib/api/helpers'

export const runtime = 'nodejs'

// Every student with their CRM status (see migration 047). The list is small
// enough to filter and sort in the browser.
export const GET = guarded(async () => {
  const admin = await getAdminUser()
  if (!admin) return err('Forbidden', 403)

  const db = createAdminClient()
  const { data, error } = await db.rpc('admin_crm_students', {})
  if (error) {
    console.error('[admin/crm/students]', error)
    return err('Failed to load students', 500)
  }
  return NextResponse.json({ students: data ?? [] })
})
