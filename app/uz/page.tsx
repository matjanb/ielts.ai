import { HomeEntry } from '@/components/landing/HomeEntry'
import { homeMetadata } from '@/lib/i18n/meta'

// The home page at /uz. English: app/page.tsx.
export const generateMetadata = () => homeMetadata('uz')

export default function LocalizedHome() {
  return <HomeEntry />
}
