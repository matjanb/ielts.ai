import { passageLines, splitByMarks, type Mark } from '@/lib/utils/passage'

/** The Reading passage, with optional highlights. */
export function PassageText({ text, marks = [], onMarkClick }: {
  text: string
  marks?: Mark[]
  onMarkClick?: (mark: Mark, element: HTMLElement) => void
}) {
  return (
    <div lang="en" style={{ fontSize: 16, color: 'var(--text)', lineHeight: 1.7, display: 'flex', flexDirection: 'column', gap: 12 }}>
      {passageLines(text).map((line, i) => {
        const own = marks.filter(m => m.line === i)
        const content = own.length === 0 ? line.text : splitByMarks(line.text, own).map(({ text: piece, mark }, k) => mark ? (
          <mark key={k} data-mark={mark.id} title={mark.note || undefined}
            onClick={onMarkClick && (e => onMarkClick(mark, e.currentTarget))}
            style={{ background: '#fde68a', color: '#111', cursor: onMarkClick ? 'pointer' : undefined, borderBottom: mark.note ? '2px solid #b3261e' : undefined }}>
            {piece}
          </mark>
        ) : piece)
        if (line.kind === 'title') {
          return <p key={i} data-line={i} style={{ fontWeight: 700, color: 'var(--text)', fontSize: 17, margin: 0 }}>{content}</p>
        }
        if (line.kind === 'subtitle') {
          return <p key={i} data-line={i} style={{ fontStyle: 'italic', fontWeight: 600, color: 'var(--text)', margin: 0 }}>{content}</p>
        }
        if (line.letter) {
          return (
            <div key={i} style={{ display: 'flex', gap: 10 }}>
              <span style={{ flexShrink: 0, width: 22, height: 22, borderRadius: 6, background: 'var(--accent-soft)', color: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, marginTop: 2, userSelect: 'none' }}>
                {line.letter}
              </span>
              <p data-line={i} style={{ flex: 1, margin: 0, minWidth: 0 }}>{content}</p>
            </div>
          )
        }
        return <p key={i} data-line={i} style={{ color: 'var(--text)', margin: 0 }}>{content}</p>
      })}
    </div>
  )
}
