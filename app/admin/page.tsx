import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getAdminUser } from '@/lib/api/admin'
import { AdminClient } from './AdminClient'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { robots: { index: false, follow: false } }

export default async function AdminPage() {
  // Server-side gate: non-admins (and anonymous users) never see the panel.
  // They get the ordinary 404 page, so /admin looks like a page that isn't there.
  const admin = await getAdminUser()
  if (!admin) notFound()
  return <AdminClient />
}
