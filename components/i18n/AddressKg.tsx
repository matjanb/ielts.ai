'use client'

import type { ReactNode } from 'react'
import texts from '@/locales/kg.json'
import { AddressLanguage } from '@/lib/i18n/LanguageContext'

// One file for each language, so that a page at /kg loads only its own texts,
// as a file the browser keeps, not as a part of every page.
export default function AddressKg({ children }: { children: ReactNode }) {
  return <AddressLanguage language="kg" translations={texts}>{children}</AddressLanguage>
}
