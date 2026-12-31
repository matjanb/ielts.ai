import type { Metadata } from 'next'
import type { ReactNode } from 'react'

// A service page: it gets a tab name, and search engines are asked to leave it out.
export const metadata: Metadata = {
  title: 'Reset your password · ielts.camp',
  robots: { index: false, follow: true },
}

export default function ForgotPasswordLayout({ children }: { children: ReactNode }) {
  return children
}
