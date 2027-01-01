import { CheckerPage } from '@/components/checker/CheckerPage'
import { checkerMetadata } from '@/lib/i18n/meta'

// The free essay checker at /kg/essay-checker. English: app/essay-checker/page.tsx.
export const generateMetadata = () => checkerMetadata('kg')

export default function LocalizedChecker() {
  return <CheckerPage lang="kg" />
}
