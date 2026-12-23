'use client'

import { OopsScreen } from '@/components/oops/OopsScreen'

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <OopsScreen kind="error" onRetry={reset} />
}
