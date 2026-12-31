import type { Metadata } from 'next'
import { PricingPage } from '@/components/pricing/PricingPage'
import { SITE_URL } from '@/lib/siteUrl'


export const metadata: Metadata = {
  title: 'Pricing · ielts.camp',
  description: 'Start free with a full IELTS mock test marked by AI. Pro opens unlimited tests, practice and marking.',
  alternates: { canonical: `${SITE_URL}/pricing` },
}

export default function Page() {
  return <main><PricingPage /></main>
}
