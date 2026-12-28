import type { Metadata } from 'next'
import { PricingPage } from '@/components/pricing/PricingPage'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://ielts.camp'

export const metadata: Metadata = {
  title: 'Pricing · ielts.camp',
  description: 'Start free with a full IELTS mock test marked by AI. Pro opens unlimited tests, practice and marking.',
  alternates: { canonical: `${SITE_URL}/pricing` },
}

export default function Page() {
  return <main><PricingPage /></main>
}
