import { AdminShell } from '@/components/admin/AdminShell'
import { OverviewClient } from '@/components/admin/OverviewClient'

export default function AdminPage() {
  return (
    <AdminShell title="Обзор" subtitle="Главное о сайте и учениках на сегодня">
      <OverviewClient />
    </AdminShell>
  )
}
