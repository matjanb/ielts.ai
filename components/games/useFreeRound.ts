'use client'

import { useEffect, useState } from 'react'
import { getEntitlement } from '@/lib/services/entitlement'
import { canPlayFree, type GameId } from '@/lib/games/engine'

const KEY = 'ielts-games'
const today = () => new Date().toLocaleDateString('en-CA')

function played(): Partial<Record<GameId, string>> {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') } catch { return {} }
}

/** Remember that today's free round of this game has been used. */
export function markPlayed(game: GameId) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...played(), [game]: today() })) } catch { /* private mode */ }
}

/**
 * Games cost us nothing to run, so the free limit is kept in the browser only.
 * `null` while the account is still being read.
 */
export function useAccess() {
  const [subscribed, setSubscribed] = useState<boolean | null>(null)
  useEffect(() => { getEntitlement().then(e => setSubscribed(e.subscribed)) }, [])
  return {
    subscribed,
    canPlay: (game: GameId) => subscribed === true || canPlayFree(played(), game, today()),
  }
}
