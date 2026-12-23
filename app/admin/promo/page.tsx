import { AdminShell } from '@/components/admin/AdminShell'
import { PromoCodesPanel } from '../PromoCodesPanel'

export default function Page() {
  return (
    <AdminShell title="Промокоды" subtitle="Скидки для учеников и сколько раз их использовали">
      <PromoCodesPanel />
    </AdminShell>
  )
}
