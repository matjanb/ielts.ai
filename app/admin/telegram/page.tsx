import { AdminShell } from '@/components/admin/AdminShell'
import { TelegramPanel } from '../TelegramPanel'

export default function Page() {
  return (
    <AdminShell title="Telegram" subtitle="Бот, рассылки и сообщения ученикам">
      <TelegramPanel />
    </AdminShell>
  )
}
