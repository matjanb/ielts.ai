import { HomeEntry } from '@/components/landing/HomeEntry'
import { homeMetadata } from '@/lib/i18n/meta'

// The home page at /kz. English: app/page.tsx.
export const generateMetadata = () => homeMetadata('kz')

export default function LocalizedHome() {
  return <HomeEntry />
}
