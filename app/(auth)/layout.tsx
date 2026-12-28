import Link from 'next/link'
import { ThemeProvider } from '@/components/providers/ThemeProvider'
import { LanguageProvider } from '@/lib/i18n/LanguageContext'
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import type { ReactNode } from 'react'
import { DotMark, Wordmark } from '@/components/brand/DotMark'

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <div style={{ minHeight: 'var(--full-h)', background: 'var(--bg)', display: 'flex', flexDirection: 'column' }}>
          {/* Top bar */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px clamp(20px, 3vw, 32px)', borderBottom: '1px solid var(--border)' }}>
            <Link href="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 10, fontFamily: 'var(--font-display)', fontWeight: 600, letterSpacing: '-0.025em', fontSize: 20, color: 'var(--text)', textDecoration: 'none' }}>
              <DotMark size={27} />
              <Wordmark />
            </Link>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><LanguageSwitcher /><ThemeToggle /></div>
          </div>

          {/* Content */}
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '48px 24px' }}>
            {children}
          </div>
        </div>
      </LanguageProvider>
    </ThemeProvider>
  )
}
