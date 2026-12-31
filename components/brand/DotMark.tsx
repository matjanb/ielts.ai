// The ielts.camp mark: a 9 drawn with answer-sheet bubbles, set evenly along one
// smooth line. app/icon.svg and the png icons show the same dots.
const NINE = [
  [20.5, 34.4], [10.7, 31.1], [5.4, 22.2], [7.3, 12.0], [15.4, 5.5], [25.8, 6.0], [33.3, 13.1], [34.3, 23.4],
  [34.4, 33.9], [32.2, 44.2], [25, 51.8], [14.6, 54.6],
]

export function DotMark({ size = 22 }: { size?: number }) {
  return (
    <svg className="dm" width={(size * 40) / 60} height={size} viewBox="0 0 40 60" aria-hidden="true" style={{ flexShrink: 0, display: 'block' }}>
      {NINE.map(([x, y]) => <circle key={`${x} ${y}`} cx={x} cy={y} r={4.7} />)}
      {/* Santa hat, shown by globals.css only in the New Year season */}
      <g className="dm-hat" transform="rotate(-14 19 6)">
        <path d="M5 5C6-9 17-17 27-13c6 2.5 10 9 11.5 16-3.5-4-7.5-6-11.5-5l4 7z" fill="#e5484d" stroke="#b62f35" strokeWidth=".9" strokeLinejoin="round" />
        <rect x="1.5" y="1.5" width="32" height="8.5" rx="4.25" fill="#fff" stroke="#c3cee2" strokeWidth=".9" />
        <circle cx="39" cy="4.5" r="4.4" fill="#fff" stroke="#c3cee2" strokeWidth=".9" />
      </g>
    </svg>
  )
}

export function Wordmark({ text = 'ielts.camp' }: { text?: string }) {
  return <span style={{ whiteSpace: 'nowrap' }}>{text}</span>
}
