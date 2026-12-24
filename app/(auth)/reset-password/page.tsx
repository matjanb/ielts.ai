import { Suspense } from 'react'
import type { Metadata } from 'next'
import ResetPasswordClient from './ResetPasswordClient'

// The address holds a one-time key: keep it out of search and out of Referer.
export const metadata: Metadata = { robots: { index: false }, referrer: 'no-referrer' }

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordClient />
    </Suspense>
  )
}
