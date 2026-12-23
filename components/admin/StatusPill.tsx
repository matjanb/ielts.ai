import { STATUS, type CrmStatus } from './crm'

export function StatusDot({ status }: { status: CrmStatus }) {
  const s = STATUS[status]
  return <span className={`st-dot${s.filled ? ' f' : ''}`} style={{ color: s.color }} />
}

export function StatusPill({ status }: { status: CrmStatus }) {
  return (
    <span className="st-pill" title={STATUS[status].hint}>
      <StatusDot status={status} />
      {STATUS[status].label}
    </span>
  )
}
