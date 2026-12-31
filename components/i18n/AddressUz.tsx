'use client'

import type { ReactNode } from 'react'
import texts from '@/locales/uz.json'
import { AddressLanguage } from '@/lib/i18n/LanguageContext'

// One file for each language, so that a page at /uz loads only its own texts,
// as a file the browser keeps, not as a part of every page.
export default function AddressUz({ children }: { children: ReactNode }) {
  return <AddressLanguage language="uz" translations={texts}>{children}</AddressLanguage>
}
