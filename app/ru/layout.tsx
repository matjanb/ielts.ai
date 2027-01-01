import type { ReactNode } from 'react'
import AddressRu from '@/components/i18n/AddressRu'

// Pages at /ru: the server renders them in this language, so a search engine
// reads it here and a reader never sees English first. The same four files
// stand in app/ru, app/kz, app/kg and app/uz; only the language differs.
export default function LanguageLayout({ children }: { children: ReactNode }) {
  return (
    <AddressRu>
      {/* <html lang> belongs to the layout above and says "en" until the browser
          corrects it; this says it in the page as the server sends it */}
      <div lang="ru" style={{ display: 'contents' }}>{children}</div>
    </AddressRu>
  )
}
