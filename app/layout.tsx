import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono, Lora } from 'next/font/google'
import './globals.css'
import { ThemeProvider } from '@/components/providers/ThemeProvider'
import { LanguageProvider } from '@/lib/i18n/LanguageContext'

// The three faces of sathustle.com. cyrillic-ext carries the Kazakh and Kyrgyz letters.
const geist = Geist({ variable: '--font-sans', subsets: ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext'] })
const geistMono = Geist_Mono({ variable: '--font-mono', subsets: ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext'] })
const lora = Lora({ variable: '--font-lora', subsets: ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext'], style: ['normal', 'italic'] })

// Tints the mobile status bar. iOS Safari reads theme-color once at first paint
// and ignores later JS edits, so the value must be in the initial HTML. The app
// defaults to light (theme is class-toggled, not OS-driven), so we ship the light
// bg here; ThemeProvider updates it live when the user toggles to dark.
export const viewport: Viewport = {
  themeColor: '#faf9f5',
}

export const metadata: Metadata = {
  title: 'ielts.camp',
  description: 'Mock tests, daily drills and a personal AI coach across Listening, Reading, Writing, Speaking. Built around the real computer-based IELTS Academic format.',
  keywords: ['IELTS', 'AI', 'preparation', 'band score', 'mock test', 'writing', 'speaking'],
  openGraph: {
    title: 'ielts.camp — AI-powered IELTS prep',
    description: 'Your shortest path to Band 8+',
    type: 'website',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${geist.variable} ${geistMono.variable} ${lora.variable}`}>
      {/* min-height comes from globals.css (var(--full-h)) — min-h-screen would
          overshoot under the large-monitor body zoom */}
      <body className="antialiased">
        <ThemeProvider>
          <LanguageProvider>
            {children}
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
