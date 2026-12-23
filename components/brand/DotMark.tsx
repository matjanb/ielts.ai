// The ielts.camp mark: a 9 drawn with answer-sheet bubbles. Lit dots are
// yellow, empty ones are outlined. Inside an element with the class
// "dm-host", hovering makes the dots jump in a wave (see globals.css).
const M9 = ['111', '101', '111', '001', '111']

export function DotMark({ size = 22 }: { size?: number }) {
  return (
    <svg className="dm" width={(size * 36) / 60} height={size} viewBox="0 0 36 60" aria-hidden="true" style={{ flexShrink: 0, display: 'block' }}>
      {M9.flatMap((row, y) => [...row].map((d, x) => d === '1'
        ? <circle key={`${x}${y}`} className="on" style={{ ['--d' as string]: x + y }} cx={x * 12 + 6} cy={y * 12 + 6} r={5.2} fill="#ffd400" />
        : <circle key={`${x}${y}`} className="off" style={{ ['--d' as string]: x + y }} cx={x * 12 + 6} cy={y * 12 + 6} r={4.1} fill="none" stroke="#7a7a7a" strokeWidth={1.6} />))}
    </svg>
  )
}

// The word "ielts.camp", one span per letter, so the letters can hop in turn
// when the logo is hovered (see .dm-word in globals.css).
export function Wordmark({ text = 'ielts.camp' }: { text?: string }) {
  return (
    <span className="dm-word" aria-label={text}>
      {[...text].map((ch, i) => <span key={i} aria-hidden="true" style={{ ['--i' as string]: i }}>{ch}</span>)}
    </span>
  )
}
