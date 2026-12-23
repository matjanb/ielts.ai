import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getAdminUser } from '@/lib/api/admin'

// One gate for every page under /admin, including pages added later: anyone
// who is not an admin gets the ordinary 404, decided on the server before any
// admin code or data reaches the browser. Each admin API route still checks
// getAdminUser() itself, because a layout does not protect /api.
export const dynamic = 'force-dynamic'
export const metadata: Metadata = { robots: { index: false, follow: false } }

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await getAdminUser()
  if (!admin) notFound()
  return <>{children}</>
}
