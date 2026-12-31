'use client'

import { useCallback, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { getEntitlement } from '@/lib/services/entitlement'
import { canPlayFree, dayMarked, type GameId, type Played } from '@/lib/games/engine'

const KEY = 'ielts-games-days'
const today = () => new Date().toLocaleDateString('en-CA')

function store(): Record<string, Played> {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {} } catch { return {} }
}

/**
 * Games cost us nothing to run, so the free limit is kept in the browser only,
 * separately for each account that signs in here.
 */
export function useAccess() {
  // 'wait' while the plan is being read. 'unknown' when it could not be read:
  // then nobody is limited, because a paying student must not meet a lock.
  const [plan, setPlan] = useState<'wait' | 'free' | 'pro' | 'unknown'>('wait')
  const [account, setAccount] = useState('')

  useEffect(() => {
    // The session is read from the browser itself, with no request.
    Promise.all([getEntitlement(), createClient().auth.getSession()]).then(([ent, { data }]) => {
      setAccount(data.session?.user.id ?? '')
      setPlan(ent.subscribed ? 'pro' : 'free')
    }).catch(() => setPlan('unknown'))
  }, [])

  /** Remember that today's free round of this game has been used. */
  const markPlayed = useCallback((game: GameId) => {
    if (plan !== 'free') return
    try { localStorage.setItem(KEY, JSON.stringify(dayMarked(store(), account, game, today()))) } catch { /* private mode */ }
  }, [plan, account])

  return {
    ready: plan !== 'wait',
    free: plan === 'free',
    canPlay: (game: GameId) => plan !== 'free' || canPlayFree(store()[account], game, today()),
    markPlayed,
  }
}
