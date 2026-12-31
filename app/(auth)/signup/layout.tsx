import type { Metadata } from 'next'
import type { ReactNode } from 'react'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://ielts.camp'

// The sign-up page itself runs in the browser, so its tab name and description live here.
export const metadata: Metadata = {
  title: 'Create an account · ielts.camp',
  description: 'Create a free ielts.camp account: one full IELTS mock test with AI marking, no card needed.',
  alternates: { canonical: `${SITE_URL}/signup` },
}

export default function SignupLayout({ children }: { children: ReactNode }) {
  return children
}
