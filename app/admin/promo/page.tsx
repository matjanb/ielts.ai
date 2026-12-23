import { AdminShell } from '@/components/admin/AdminShell'
import { PromoCodesPanel } from '../PromoCodesPanel'
import { requireAdmin } from '../gate'

export const dynamic = 'force-dynamic'

export default async function Page() {
  await requireAdmin()
  return (
    <AdminShell title="Промокоды" subtitle="Скидки для учеников и сколько раз их использовали">
      <PromoCodesPanel />
    </AdminShell>
  )
}
