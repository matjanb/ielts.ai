import { HomeEntry } from '@/components/landing/HomeEntry'
import { homeMetadata } from '@/lib/i18n/meta'

// The home page at /kg. English: app/page.tsx.
export const generateMetadata = () => homeMetadata('kg')

export default function LocalizedHome() {
  return <HomeEntry />
}
