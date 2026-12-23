'use client'

import { useEffect, useState } from 'react'
import type { CrmStudent } from './crm'

// The student list is kept in memory between admin pages, so going from the
// overview to the list (or back from a card) shows it at once and only
// refreshes quietly in the background.
let cache: CrmStudent[] | null = null
let inflight: Promise<CrmStudent[]> | null = null

class AccessLost extends Error {
  constructor() { super('Нет доступа к админке. Войди заново под аккаунтом админа.') }
}

function fetchStudents(): Promise<CrmStudent[]> {
  inflight ??= fetch('/api/admin/crm/students')
    .then(async r => {
      const d = await r.json()
      if (r.status === 401 || r.status === 403) {
        // No longer an admin (rights removed or signed out): drop what we had.
        cache = null
        throw new AccessLost()
      }
      if (!r.ok) throw new Error(d.error ?? 'Не удалось загрузить учеников')
      cache = d.students ?? []
      return cache!
    })
    .finally(() => { inflight = null })
  return inflight
}

export function cachedStudent(id: string): CrmStudent | null {
  return cache?.find(s => s.id === id) ?? null
}

export function useStudents() {
  const [students, setStudents] = useState<CrmStudent[] | null>(cache)
  const [error, setError] = useState('')
  useEffect(() => {
    let alive = true
    fetchStudents()
      .then(list => { if (alive) setStudents(list) })
      .catch(e => {
        if (!alive) return
        if (e instanceof AccessLost) { setStudents(null); setError(e.message); return }
        if (!cache) setError(e instanceof Error ? e.message : 'Нет связи с сервером')
      })
    return () => { alive = false }
  }, [])
  return { students, error }
}
