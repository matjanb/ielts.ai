import { AdminShell } from '@/components/admin/AdminShell'
import { TelegramPanel } from '../TelegramPanel'
import { requireAdmin } from '../gate'

export const dynamic = 'force-dynamic'

export default async function Page() {
  await requireAdmin()
  return (
    <AdminShell title="Telegram" subtitle="Бот, рассылки и сообщения ученикам">
      <TelegramPanel />
    </AdminShell>
  )
}
