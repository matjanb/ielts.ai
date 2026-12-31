import type { Metadata, Viewport } from 'next'
import { Inter, Geist_Mono, Lora } from 'next/font/google'
import './globals.css'
import { ThemeProvider } from '@/components/providers/ThemeProvider'
import { LanguageProvider } from '@/lib/i18n/LanguageContext'
import { FestiveLayer } from '@/components/brand/Festive'
import { SITE_URL } from '@/lib/siteUrl'

// Inter for text and headings, Lora only for the italic phrase of a heading.
// `subsets` names the files the page asks for ahead of time, not the letters the
// font has: every other subset still loads the moment a page uses its letters.
// Ahead of time go only the files of the first screen: Latin, Russian, and
// cyrillic-ext for the Kazakh and Kyrgyz letters. That is 5 files, not 16.
const inter = Inter({ variable: '--font-sans', axes: ['opsz'], subsets: ['latin', 'cyrillic', 'cyrillic-ext'] })
// the mono face is for clocks and counters deep inside the cabinet
const geistMono = Geist_Mono({ variable: '--font-mono', subsets: ['latin'], preload: false })
const lora = Lora({ variable: '--font-lora', subsets: ['latin', 'cyrillic'], style: ['italic'] })

// Tints the mobile status bar. iOS Safari reads theme-color once at first paint
// and ignores later JS edits, so the value must be in the initial HTML. The app
// defaults to light (theme is class-toggled, not OS-driven), so we ship the light
// bg here; ThemeProvider updates it live when the user toggles to dark.
export const viewport: Viewport = {
  themeColor: '#faf9f5',
}


export const metadata: Metadata = {
  // relative addresses in the tags below (the preview picture) are built from this
  metadataBase: new URL(SITE_URL),
  title: 'ielts.camp',
  description: 'Mock tests, daily drills and a personal AI coach across Listening, Reading, Writing, Speaking. Built around the real computer-based IELTS Academic format.',
  keywords: ['IELTS', 'AI', 'preparation', 'band score', 'mock test', 'writing', 'speaking'],
  // no title or description here: each page's own are used for its link preview
  openGraph: {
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
