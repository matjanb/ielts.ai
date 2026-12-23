'use client'

import type { CSSProperties } from 'react'
import { useLanguage } from '@/lib/i18n/LanguageContext'

/** Shown next to every band the AI gives. Reading and Listening don't need it:
    those are counted from the answer key. `mock` is the mixed overall band. */
export function AiScoreNote({ mock = false, style }: { mock?: boolean; style?: CSSProperties }) {
  const { t } = useLanguage()
  return (
    <p style={{ fontSize: 12.5, lineHeight: 1.5, color: 'var(--text-2)', maxWidth: 460, margin: '0 auto', textAlign: 'center', ...style }}>
      {t(mock ? 'common.aiScoreNoteMock' : 'common.aiScoreNote')}
    </p>
  )
}
