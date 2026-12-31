import { Clock } from 'lucide-react'
import { formatClock } from '@/lib/mock/timing'
import { TimeLeftNote } from '@/components/test/TimeLeftNote'

/**
 * `announce` tells a screen reader that 10, 5 and 1 minutes are left. Only for
 * the long clock of a section: a one- or two-minute countdown, and Speaking,
 * where the student is talking, stay silent.
 */
export function ExamClock({ seconds, label, warnAt = 300, announce = false }: { seconds: number; label?: string; warnAt?: number; announce?: boolean }) {
  const urgent = seconds < warnAt
  return (
    <span role="timer" style={{
      display: 'inline-flex', alignItems: 'center', gap: 7, padding: '5px 12px', borderRadius: 8, whiteSpace: 'nowrap',
      fontSize: 13, fontWeight: 700, fontVariantNumeric: 'tabular-nums',
      background: urgent ? '#ffd9d4' : '#fff', color: urgent ? '#a11a0c' : '#111',
    }}>
      <Clock size={13} strokeWidth={2.2} />
      {label && <span style={{ fontWeight: 600 }}>{label}</span>}
      {formatClock(seconds)}
      {announce && <TimeLeftNote seconds={seconds} />}
    </span>
  )
}
