'use client'

import type { ReactNode } from 'react'
import texts from '@/locales/kz.json'
import { AddressLanguage } from '@/lib/i18n/LanguageContext'

// One file for each language, so that a page at /kz loads only its own texts,
// as a file the browser keeps, not as a part of every page.
export default function AddressKz({ children }: { children: ReactNode }) {
  return <AddressLanguage language="kz" translations={texts}>{children}</AddressLanguage>
}
