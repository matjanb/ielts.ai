import { CheckerPage } from '@/components/checker/CheckerPage'
import { checkerMetadata } from '@/lib/i18n/meta'

// The free essay checker at /uz/essay-checker. English: app/essay-checker/page.tsx.
export const generateMetadata = () => checkerMetadata('uz')

export default function LocalizedChecker() {
  return <CheckerPage lang="uz" />
}
