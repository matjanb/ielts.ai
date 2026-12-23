import { AdminShell } from '@/components/admin/AdminShell'
import { OverviewClient } from '@/components/admin/OverviewClient'
import { requireAdmin } from './gate'

export const dynamic = 'force-dynamic'

export default async function AdminPage() {
  await requireAdmin()
  return (
    <AdminShell title="Обзор" subtitle="Главное о сайте и учениках на сегодня">
      <OverviewClient />
    </AdminShell>
  )
}
