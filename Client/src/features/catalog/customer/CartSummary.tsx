import { ReceiptText } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { money, numeric } from '@/lib/format'

export function CartSummary({ count, preview, children }: { count: number; preview?: bigint; children?: ReactNode }) {
  const { t } = useTranslation('storefront')
  return (
    <aside className="customer-summary" aria-label={t('cart.summaryAria')}>
      <div className="customer-summary-heading">
        <ReceiptText size={20} aria-hidden="true" />
        <h2>{t('cart.summaryTitle')}</h2>
      </div>
      <dl>
        <div>
          <dt>{t('cart.itemCountLabel')}</dt>
          <dd>{numeric(count)}</dd>
        </div>
        <div className="customer-summary-total">
          <dt>{t('cart.estimatedTotalLabel')}</dt>
          <dd>{preview === undefined ? '—' : money(preview)}</dd>
        </div>
      </dl>
      <p>{t('cart.authoritativeNote')}</p>
      {children}
    </aside>
  )
}
