'use client'

import type { CSSProperties, ReactNode } from 'react'
import { useLanguage } from '@/lib/i18n/LanguageContext'

// Grey shapes of the page that is on its way, instead of a spinner. Each one below
// repeats the size and place of the real page, so nothing jumps when it arrives.

export function Sk({ w = '100%', h = 14, r = 8, style }: { w?: number | string; h?: number | string; r?: number | string; style?: CSSProperties }) {
  return <i aria-hidden="true" className="sk" style={{ width: w, height: h, borderRadius: r, ...style }} />
}

/** Tells screen readers that the page is loading; the shapes themselves are silent. */
function Wait({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  const { t } = useLanguage()
  return <div role="status" aria-label={t('common.loading')} className={className} style={style}>{children}</div>
}

const Title = () => <><Sk w="min(260px, 60%)" h={34} /><Sk w="min(380px, 85%)" h={16} style={{ margin: '12px 0 28px' }} /></>
const Card = ({ h, children }: { h?: number; children?: ReactNode }) => (
  <div className="card hub-card" style={{ minHeight: h }}>{children ?? <><Sk w="45%" h={18} style={{ marginBottom: 22 }} /><SkLines n={4} /></>}</div>
)

/** Lines of text, the last one shorter. */
export function SkLines({ n = 3, gap = 12 }: { n?: number; gap?: number }) {
  return <div style={{ display: 'grid', gap }}>{Array.from({ length: n }, (_, i) => <Sk key={i} w={i === n - 1 ? '62%' : '100%'} />)}</div>
}

/** Rows of the test lists. */
export function SkRows({ n = 6, h = 74 }: { n?: number; h?: number }) {
  return <Wait style={{ display: 'grid', gap: 8 }}>{Array.from({ length: n }, (_, i) => <Sk key={i} h={h} r={12} />)}</Wait>
}

/** Any page of the cabinet: a title and cards. */
export function SkPage({ cards = 4 }: { cards?: number }) {
  return (
    <Wait className="hub-page" style={{ width: '100%' }}>
      <Title />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 16 }}>
        {Array.from({ length: cards }, (_, i) => <Card key={i} h={230} />)}
      </div>
    </Wait>
  )
}

/** The overview: greeting, band scale, then cards. */
export function SkDashboard() {
  const stat = <div><Sk w={110} h={12} /><Sk w={76} h={42} style={{ marginTop: 8 }} /></div>
  return (
    <Wait className="hub-page" style={{ width: '100%' }}>
      <Title />
      <div className="card" style={{ padding: 'clamp(20px, 4vw, 32px)', marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>{stat}{stat}</div>
        <Sk h={10} r={9} style={{ marginTop: 27 }} />
        <Sk w="min(300px, 80%)" h={14} style={{ marginTop: 40 }} />
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 14, marginTop: 22, paddingTop: 20, borderTop: '1px solid var(--border)' }}>
          <div style={{ flex: 1 }}><Sk w={130} h={18} /><Sk w="min(220px, 90%)" style={{ marginTop: 10 }} /></div>
          <Sk w={124} h={48} r="var(--radius-btn)" />
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 16 }}><Card h={360} /><Card h={360} /></div>
    </Wait>
  )
}

/** The card shown before a test starts. */
export function SkTestStart() {
  return (
    <Wait style={{ width: '100%', maxWidth: 480, margin: 'auto', padding: 16 }}>
      <div className="card" style={{ padding: 40, display: 'grid', justifyItems: 'center', gap: 16 }}>
        <Sk w={56} h={56} r={16} /><Sk w="70%" h={26} /><Sk w="85%" />
        <Sk h={76} r={12} style={{ margin: '10px 0' }} /><Sk h={48} r={12} />
      </div>
    </Wait>
  )
}

/** One column of questions: practice, results, task text. */
export function SkQuestions({ note }: { note?: string }) {
  return (
    <Wait style={{ width: '100%', maxWidth: 760, margin: '0 auto', padding: '32px 16px' }}>
      <Sk w="55%" h={28} style={{ marginBottom: 14 }} />
      {note && <p style={{ margin: '0 0 20px', fontSize: 14, color: 'var(--text-2)' }}>{note}</p>}
      <div style={{ display: 'grid', gap: 16 }}><Card h={170} /><Card h={170} /><Card h={170} /></div>
    </Wait>
  )
}
