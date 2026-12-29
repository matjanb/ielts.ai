// Shown inside the cabinet while a slow page loads: quiet grey blocks.
export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="hub-page page-wait">
      <i style={{ width: 'min(280px, 60%)', height: 36, marginBottom: 24 }} />
      <i style={{ height: 220, marginBottom: 16 }} />
      <i style={{ height: 160 }} />
    </div>
  )
}
