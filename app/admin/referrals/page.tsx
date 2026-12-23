import { AdminShell } from '@/components/admin/AdminShell'
import { ReferralsPanel } from '../ReferralsPanel'
import { requireAdmin } from '../gate'

export const dynamic = 'force-dynamic'

export default async function Page() {
  await requireAdmin()
  return (
    <AdminShell title="Рефералы" subtitle="Кто кого привёл и сколько из них заплатили">
      <ReferralsPanel />
    </AdminShell>
  )
}
