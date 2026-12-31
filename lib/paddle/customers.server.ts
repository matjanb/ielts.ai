import 'server-only'
import type { createAdminClient } from '@/lib/supabase/admin'

type Admin = ReturnType<typeof createAdminClient>

/** Remembers who paid for an account: one student can pay under several emails. */
export async function rememberCustomer(admin: Admin, userId: string, customerId: string | undefined) {
  if (!customerId?.startsWith('ctm_')) return
  const { error } = await admin.from('paddle_customers').insert({ user_id: userId, customer_id: customerId })
  if (error && error.code !== '23505') throw new Error(`paddle customer not saved: ${error.message}`)
}

/** All Paddle customers of an account. Throws when they cannot be read. */
export async function customersOf(admin: Admin, userId: string, ...known: (string | null | undefined)[]): Promise<string[]> {
  const { data, error } = await admin.from('paddle_customers').select('customer_id').eq('user_id', userId)
  if (error) throw new Error(`paddle customers not read: ${error.message}`)
  return [...new Set([...known, ...data.map(r => r.customer_id)])].filter((id): id is string => !!id?.startsWith('ctm_'))
}
