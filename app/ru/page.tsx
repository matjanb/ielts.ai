import { HomeEntry } from '@/components/landing/HomeEntry'
import { homeMetadata } from '@/lib/i18n/meta'

// The home page at /ru. English: app/page.tsx.
export const generateMetadata = () => homeMetadata('ru')

export default function LocalizedHome() {
  return <HomeEntry />
}
