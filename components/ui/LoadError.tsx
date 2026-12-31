'use client'

import { useLanguage } from '@/lib/i18n/LanguageContext'
import { Empty } from './Empty'

/** Data did not arrive: says so and offers another try, instead of an "empty" page. */
export function LoadError({ onRetry, children }: { onRetry: () => void; children?: React.ReactNode }) {
  const { t } = useLanguage()
  return (
    <div role="alert">
      <Empty art="questions" title={t('common.loadFailed')} text={t('common.loadFailedNote')}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <button type="button" className="btn btn-primary" onClick={onRetry}>{t('common.reload')}</button>
          {children}
        </div>
      </Empty>
    </div>
  )
}
