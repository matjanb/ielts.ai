import { AdminShell } from '@/components/admin/AdminShell'

// Shown the instant a menu item is clicked, while the server prepares the page.
export default function Loading() {
  return (
    <AdminShell title=" ">
      <div className="adm-grid">
        {[0, 1, 2, 3].map(i => <div key={i} className="card adm-kpi adm-skel" style={{ height: 112 }} />)}
      </div>
      <div className="card adm-skel" style={{ height: 320, marginTop: 30 }} />
    </AdminShell>
  )
}
