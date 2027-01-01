'use client'

import type { ReactNode } from 'react'
import texts from '@/locales/ru.json'
import { AddressLanguage } from '@/lib/i18n/LanguageContext'

// One file for each language, so that a page at /ru loads only its own texts,
// as a file the browser keeps, not as a part of every page.
export default function AddressRu({ children }: { children: ReactNode }) {
  return <AddressLanguage language="ru" translations={texts}>{children}</AddressLanguage>
}
