import { AdminShell } from '@/components/admin/AdminShell'
import { StudentsClient } from '@/components/admin/StudentsClient'
import { STATUS_ORDER, type CrmStatus } from '@/components/admin/crm'
import { requireAdmin } from '../gate'

export const dynamic = 'force-dynamic'

export default async function StudentsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireAdmin()
  const { status } = await searchParams
  const initial = STATUS_ORDER.includes(status as CrmStatus) ? (status as CrmStatus) : null
  return (
    <AdminShell title="Ученики" subtitle="Все, кто зарегистрировался, и где каждый из них сейчас">
      <StudentsClient initialStatus={initial} />
    </AdminShell>
  )
}
