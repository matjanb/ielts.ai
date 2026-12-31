import type { Metadata } from 'next'
import LoginClient from './LoginClient'
import { SITE_URL } from '@/lib/siteUrl'


export const metadata: Metadata = {
  title: 'Sign in · ielts.camp',
  description: 'Sign in to ielts.camp to continue your IELTS mock tests, practice and study plan.',
  alternates: { canonical: `${SITE_URL}/login` },
}

export default function LoginPage() {
  return <LoginClient />
}
