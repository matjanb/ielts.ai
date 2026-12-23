// Shared CRM vocabulary: the lifecycle statuses computed by admin_crm_students()
// (migration 047), their Russian labels, and small date helpers.

export type CrmStatus =
  | 'unconfirmed' | 'idle' | 'active' | 'cooling' | 'lost' | 'paying' | 'gifted' | 'churned'

export interface CrmStudent {
  id: string
  email: string
  full_name: string | null
  created_at: string
  email_confirmed_at: string | null
  last_sign_in_at: string | null
  last_activity_at: string | null
  tests_done: number
  writing_done: number
  speaking_done: number
  best_band: number | null
  target_band: number | null
  country: string | null
  preferred_language: string | null
  telegram_linked: boolean
  subscription_status: string
  subscription_expires_at: string | null
  lifetime_access: boolean
  subscription_plan: string | null
  subscription_source: string | null
  has_paid: boolean
  is_admin: boolean
  notes_count: number
  status: CrmStatus
}

// Order = the path a student takes, from sign-up to paying (or leaving).
export const STATUS_ORDER: CrmStatus[] = ['unconfirmed', 'idle', 'active', 'cooling', 'lost', 'paying', 'gifted', 'churned']

export const STATUS: Record<CrmStatus, { label: string; hint: string; color: string; filled: boolean }> = {
  unconfirmed: { label: 'Не подтвердил почту', hint: 'Зарегистрировался, но не нажал ссылку в письме', color: 'var(--text-3)', filled: false },
  idle:        { label: 'Ничего не делал',     hint: 'Подтвердил почту, но не прошёл ни одного задания', color: 'var(--warn)', filled: false },
  active:      { label: 'Занимается',          hint: 'Занимался за последние 7 дней', color: 'var(--text)', filled: true },
  cooling:     { label: 'Остывает',            hint: 'Не занимался от 7 до 21 дня', color: 'var(--warn)', filled: true },
  lost:        { label: 'Пропал',              hint: 'Не занимался больше 21 дня', color: 'var(--danger)', filled: false },
  paying:      { label: 'Платит',              hint: 'Есть оплаченная подписка', color: '#ffd400', filled: true },
  gifted:      { label: 'Доступ в подарок',    hint: 'Доступ выдан вручную из админки', color: 'var(--info)', filled: true },
  churned:     { label: 'Перестал платить',    hint: 'Платил раньше, сейчас подписки нет', color: 'var(--danger)', filled: true },
}

export const LANG: Record<string, string> = { en: 'English', ru: 'Русский', kz: 'Қазақша', kg: 'Кыргызча', uz: 'Oʻzbekcha' }
export const PLAN: Record<string, string> = { '1mo': '1 месяц', '3mo': '3 месяца', '12mo': '1 год', admin: 'Выдан вручную' }

const DAY = 864e5

export function ago(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / DAY)
  if (d <= 0) return 'сегодня'
  if (d === 1) return 'вчера'
  if (d < 30) return `${d} дн. назад`
  const m = Math.floor(d / 30)
  return m < 12 ? `${m} мес. назад` : `${Math.floor(m / 12)} г. назад`
}

export function date(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function dateTime(iso: string): string {
  return new Date(iso).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export function displayName(s: Pick<CrmStudent, 'full_name' | 'email'>): string {
  return s.full_name?.trim() || s.email.split('@')[0]
}

export function initials(s: Pick<CrmStudent, 'full_name' | 'email'>): string {
  const parts = displayName(s).split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?'
}

export function hasAccess(s: Pick<CrmStudent, 'lifetime_access' | 'subscription_expires_at'>): boolean {
  return s.lifetime_access || (s.subscription_expires_at != null && new Date(s.subscription_expires_at).getTime() > Date.now())
}

export const band = (n: number | null | undefined) => (n == null ? '—' : Number(n).toFixed(1))
