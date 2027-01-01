import { HomeEntry } from '@/components/landing/HomeEntry'
import { homeMetadata } from '@/lib/i18n/meta'

// The English home page. The same page in the other languages: app/ru/page.tsx and its three neighbours.
export const generateMetadata = () => homeMetadata('en')

export default function LandingPage() {
  return <HomeEntry />
}
