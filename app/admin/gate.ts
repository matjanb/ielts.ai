import 'server-only'
import { notFound } from 'next/navigation'
import { getAdminUser } from '@/lib/api/admin'

// Every admin page calls this first: anyone who is not an admin gets a 404.
export async function requireAdmin() {
  const admin = await getAdminUser()
  if (!admin) notFound()
  return admin
}
