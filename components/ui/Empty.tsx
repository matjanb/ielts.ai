import { Spy, Questions, Grad } from '@/components/landing/Doodles'

// An empty page says what to do next, with one of the home page's drawings
// beside it, in place of a bare "nothing here yet".
const ART = { spy: Spy, questions: Questions, grad: Grad }

export function Empty({ art, title, text, children }: { art: keyof typeof ART; title?: string; text: string; children?: React.ReactNode }) {
  const Art = ART[art]
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: '14px 22px', padding: '26px 20px', textAlign: 'left' }}>
      <span className="ink" style={{ flex: 'none', width: 92 }}><Art /></span>
      <div style={{ minWidth: 0, flex: '0 1 420px' }}>
        {title && <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--text)', marginBottom: 4 }}>{title}</div>}
        <div style={{ fontSize: 14.5, lineHeight: 1.55, color: 'var(--text-2)' }}>{text}</div>
        {children && <div style={{ marginTop: 14 }}>{children}</div>}
      </div>
    </div>
  )
}
