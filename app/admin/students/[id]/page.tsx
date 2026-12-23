import { AdminShell } from '@/components/admin/AdminShell'
import { StudentClient } from '@/components/admin/StudentClient'

export default async function StudentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <AdminShell title="Карточка ученика">
      <StudentClient id={id} />
    </AdminShell>
  )
}
