import 'server-only'
import { notFound } from 'next/navigation'
import { getAdminUser } from '@/lib/api/admin'

// Second check inside each admin page, on top of app/admin/layout.tsx: a page
// can be rendered without its layout, so it guards itself too. getAdminUser()
// is cached per request, so this costs no extra trip to the database.
export async function requireAdmin() {
  const admin = await getAdminUser()
  if (!admin) notFound()
  return admin
}
