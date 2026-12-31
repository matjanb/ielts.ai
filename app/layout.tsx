import type { Metadata, Viewport } from 'next'
import { Inter, Geist_Mono, Lora } from 'next/font/google'
import './globals.css'
import { ThemeProvider } from '@/components/providers/ThemeProvider'
import { LanguageProvider } from '@/lib/i18n/LanguageContext'
import { FestiveLayer } from '@/components/brand/Festive'

// Inter for text and headings, Lora only for the italic phrase of a heading.
// cyrillic-ext carries the Kazakh and Kyrgyz letters.
const inter = Inter({ variable: '--font-sans', axes: ['opsz'], subsets: ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext'] })
const geistMono = Geist_Mono({ variable: '--font-mono', subsets: ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext'] })
const lora = Lora({ variable: '--font-lora', subsets: ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext'], style: ['normal', 'italic'] })

// Tints the mobile status bar. iOS Safari reads theme-color once at first paint
// and ignores later JS edits, so the value must be in the initial HTML. The app
// defaults to light (theme is class-toggled, not OS-driven), so we ship the light
// bg here; ThemeProvider updates it live when the user toggles to dark.
export const viewport: Viewport = {
  themeColor: '#faf9f5',
}

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://ielts.camp'

export const metadata: Metadata = {
  // relative addresses in the tags below (the preview picture) are built from this
  metadataBase: new URL(SITE_URL),
  title: 'ielts.camp',
  description: 'Mock tests, daily drills and a personal AI coach across Listening, Reading, Writing, Speaking. Built around the real computer-based IELTS Academic format.',
  keywords: ['IELTS', 'AI', 'preparation', 'band score', 'mock test', 'writing', 'speaking'],
  openGraph: {
    title: 'ielts.camp — AI-powered IELTS prep',
    description: 'Your shortest path to Band 8+',
    type: 'website',
    siteName: 'ielts.camp',
  },
  twitter: { card: 'summary_large_image' },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${geistMono.variable} ${lora.variable}`}>
      {/* min-height comes from globals.css (var(--full-h)) — min-h-screen would
          overshoot under the large-monitor body zoom */}
      <body className="antialiased">
        <ThemeProvider>
          <LanguageProvider>
            {children}
            <FestiveLayer />
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
