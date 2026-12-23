import { AdminShell } from '@/components/admin/AdminShell'
import { StudentClient } from '@/components/admin/StudentClient'
import { requireAdmin } from '../../gate'

export const dynamic = 'force-dynamic'

export default async function StudentPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin()
  const { id } = await params
  return (
    <AdminShell title="Карточка ученика">
      <StudentClient id={id} />
    </AdminShell>
  )
}
