// Shown inside the dashboard while the next page loads: three dots of the
// logo blinking in turn.
export default function Loading() {
  return (
    <div role="status" aria-label="Loading" style={{ flex: 1, display: 'grid', placeItems: 'center', minHeight: 320 }}>
      <div style={{ display: 'flex', gap: 10 }}>
        {[0, 1, 2].map(i => (
          <span key={i} style={{ width: 14, height: 14, borderRadius: '50%', background: 'var(--accent)', animation: `dotBlink 1s ease-in-out ${i * 0.15}s infinite` }} />
        ))}
      </div>
    </div>
  )
}
