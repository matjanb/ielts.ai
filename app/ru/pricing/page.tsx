import { PricingPage } from '@/components/pricing/PricingPage'
import { pricingMetadata } from '@/lib/i18n/meta'

// The prices at /ru/pricing. English: app/pricing/page.tsx.
export const generateMetadata = () => pricingMetadata('ru')

export default function LocalizedPricing() {
  return <main><PricingPage /></main>
}
