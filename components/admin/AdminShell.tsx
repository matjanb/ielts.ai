'use client'

// The frame of every admin page: a left menu on desktop, a scrollable row of
// tabs on phones. Same black/yellow look and dotted 9 logo as the student area.
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { DotMark, Wordmark } from '@/components/brand/DotMark'
import './admin.css'

const NAV = [
  { href: '/admin', label: 'Обзор', icon: <path d="M3 11l9-7 9 7v9a2 2 0 0 1-2 2h-4v-7h-6v7H5a2 2 0 0 1-2-2z" /> },
  { href: '/admin/students', label: 'Ученики', icon: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18.5 20a6.5 6.5 0 0 0-3-5.5" /></> },
  { href: '/admin/promo', label: 'Промокоды', icon: <><path d="M3 9V5a2 2 0 0 1 2-2h4l12 12-6 6L3 9z" /><circle cx="7.5" cy="7.5" r="1.5" /></> },
  { href: '/admin/referrals', label: 'Рефералы', icon: <><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1" /><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" /></> },
  { href: '/admin/telegram', label: 'Telegram', icon: <path d="M21 4L3 11l6 2 2 6 3-4 5 4z" /> },
]

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      {children}
    </svg>
  )
}

export function AdminShell({ title, subtitle, actions, children }: { title: string; subtitle?: string; actions?: ReactNode; children: ReactNode }) {
  const pathname = usePathname()
  const isOn = (href: string) => (href === '/admin' ? pathname === '/admin' : pathname.startsWith(href))

  return (
    <div className="adm">
      <aside className="adm-side">
        <Link href="/admin" className="adm-brand dm-host">
          <DotMark size={26} />
          <span>
            <b><Wordmark /></b>
            <small>админка</small>
          </span>
        </Link>
        <nav className="adm-nav">
          {NAV.map(n => (
            <Link key={n.href} href={n.href} className={`adm-link${isOn(n.href) ? ' on' : ''}`}>
              <Icon>{n.icon}</Icon>
              <span>{n.label}</span>
            </Link>
          ))}
        </nav>
        <Link href="/dashboard" className="adm-back">← В кабинет ученика</Link>
      </aside>

      <main className="adm-main page-in">
        <header className="adm-head">
          <div>
            <h1>{title}</h1>
            {subtitle && <p>{subtitle}</p>}
          </div>
          {actions}
        </header>
        {children}
      </main>
    </div>
  )
}
