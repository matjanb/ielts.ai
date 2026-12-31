import { CheckerPage } from '@/components/checker/CheckerPage'
import { checkerMetadata } from '@/lib/i18n/meta'

// The free essay checker in English. The same page in the other languages:
// app/ru/essay-checker/page.tsx and its three neighbours.
export const generateMetadata = async () => ({
  ...(await checkerMetadata('en')),
  keywords: ['IELTS essay checker', 'IELTS band score', 'IELTS writing checker', 'AI IELTS', 'IELTS writing feedback'],
})

export default function EssayCheckerPage() {
  return <CheckerPage lang="en" />
}
