// The ielts.camp mark: a 9 drawn with answer-sheet bubbles.
// Lit dots are filled, empty ones are outlined; the colours are in globals.css.
const M9 = ['111', '101', '111', '001', '111']

export function DotMark({ size = 22 }: { size?: number }) {
  return (
    <svg className="dm" width={(size * 36) / 60} height={size} viewBox="0 0 36 60" aria-hidden="true" style={{ flexShrink: 0, display: 'block' }}>
      {M9.flatMap((row, y) => [...row].map((d, x) => d === '1'
        ? <circle key={`${x}${y}`} className="on" cx={x * 12 + 6} cy={y * 12 + 6} r={5.2} />
        : <circle key={`${x}${y}`} className="off" cx={x * 12 + 6} cy={y * 12 + 6} r={4.1} strokeWidth={1.6} />))}
    </svg>
  )
}

export function Wordmark({ text = 'ielts.camp' }: { text?: string }) {
  return <span style={{ whiteSpace: 'nowrap' }}>{text}</span>
}
