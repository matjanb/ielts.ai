import { Clock } from 'lucide-react'
import { formatClock } from '@/lib/mock/timing'
import { TimeLeftNote } from '@/components/test/TimeLeftNote'

export function ExamClock({ seconds, label, warnAt = 300 }: { seconds: number; label?: string; warnAt?: number }) {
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
      <TimeLeftNote seconds={seconds} />
    </span>
  )
}
