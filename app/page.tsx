import { HomeEntry } from '@/components/landing/HomeEntry'
import { homeMetadata } from '@/lib/i18n/meta'

// The English home page. The same page in the other languages: app/[lang]/page.tsx.
export const generateMetadata = () => homeMetadata('en')

export default function LandingPage() {
  return <HomeEntry />
}
