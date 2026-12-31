import type { ReactNode } from 'react'
import AddressUz from '@/components/i18n/AddressUz'

// Pages at /uz: the server renders them in this language, so a search engine
// reads it here and a reader never sees English first. The same four files
// stand in app/ru, app/kz, app/kg and app/uz; only the language differs.
export default function LanguageLayout({ children }: { children: ReactNode }) {
  return (
    <AddressUz>
      {/* <html lang> belongs to the layout above and says "en" until the browser
          corrects it; this says it in the page as the server sends it */}
      <div lang="uz" style={{ display: 'contents' }}>{children}</div>
    </AddressUz>
  )
}
