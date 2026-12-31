import 'server-only'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { hedgedFetch } from '@/lib/supabase/hedgedFetch'
import type { Database } from '@/lib/types/database'

export function createAdminClient(): SupabaseClient<Database> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set')
  }
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    {
      global: { fetch: hedgedFetch },
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  )
}
