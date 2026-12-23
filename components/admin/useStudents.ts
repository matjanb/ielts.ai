'use client'

import { useEffect, useState } from 'react'
import type { CrmStudent } from './crm'

// Loads every student once for the overview and the CRM list.
export function useStudents() {
  const [students, setStudents] = useState<CrmStudent[] | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let alive = true
    fetch('/api/admin/crm/students')
      .then(async r => {
        const d = await r.json()
        if (!alive) return
        if (!r.ok) setError(d.error ?? 'Не удалось загрузить учеников')
        else setStudents(d.students ?? [])
      })
      .catch(() => alive && setError('Нет связи с сервером'))
    return () => { alive = false }
  }, [])
  return { students, error }
}
