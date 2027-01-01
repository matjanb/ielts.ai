import { CheckerPage } from '@/components/checker/CheckerPage'
import { checkerMetadata } from '@/lib/i18n/meta'

// The free essay checker at /kz/essay-checker. English: app/essay-checker/page.tsx.
export const generateMetadata = () => checkerMetadata('kz')

export default function LocalizedChecker() {
  return <CheckerPage lang="kz" />
}
