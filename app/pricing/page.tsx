import type { Metadata } from 'next'
import { Onest } from 'next/font/google'
import { PricingPage } from '@/components/pricing/PricingPage'

const onest = Onest({ subsets: ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext'], weight: ['500', '600', '700', '800'], display: 'swap' })
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://ielts.camp'

export const metadata: Metadata = {
  title: 'Pricing · ielts.camp',
  description: 'Start free with a full IELTS mock test marked by AI. Pro opens unlimited tests, practice and marking.',
  alternates: { canonical: `${SITE_URL}/pricing` },
}

export default function Page() {
  return <main className={onest.className}><PricingPage /></main>
}
