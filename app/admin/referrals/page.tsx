import { AdminShell } from '@/components/admin/AdminShell'
import { ReferralsPanel } from '../ReferralsPanel'

export default function Page() {
  return (
    <AdminShell title="Рефералы" subtitle="Кто кого привёл и сколько из них заплатили">
      <ReferralsPanel />
    </AdminShell>
  )
}
