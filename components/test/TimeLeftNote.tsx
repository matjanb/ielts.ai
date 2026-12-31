'use client'

import { useLanguage } from '@/lib/i18n/LanguageContext'

const MARKS = [1, 5, 10]

/**
 * Tells a screen reader, politely and once each, that 10, 5 and 1 minutes are
 * left: the clock itself is silent, and the test hands itself in at zero.
 */
export function TimeLeftNote({ seconds }: { seconds: number }) {
  const { t } = useLanguage()
  const under = seconds > 0 ? MARKS.find(minutes => seconds <= minutes * 60) : undefined
  return <span className="sr-only" role="status">{under ? t('qnav.timeUnder', { n: String(under) }) : ''}</span>
}
