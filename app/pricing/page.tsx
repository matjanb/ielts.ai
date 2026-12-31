import { PricingPage } from '@/components/pricing/PricingPage'
import { pricingMetadata } from '@/lib/i18n/meta'

// The English prices. The same page in the other languages: app/[lang]/pricing/page.tsx.
export const generateMetadata = () => pricingMetadata('en')

export default function Page() {
  return <main><PricingPage /></main>
}
