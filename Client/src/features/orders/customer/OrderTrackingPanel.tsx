import { BadgeCheck, CircleAlert, Clock3, CreditCard, PackageCheck, RotateCcw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { MotionStatusSwap } from '@/components/ui/MotionPrimitives'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { dateTime, money } from '@/lib/format'
import { type OrderDetails, orderStatusDescription, orderStatusLabel, orderTones } from './orders'

const statusIcons = {
  Pending: Clock3,
  StockReserved: PackageCheck,
  Paid: CreditCard,
  Confirmed: BadgeCheck,
  Compensating: RotateCcw,
  Failed: CircleAlert,
}

export function OrderTrackingPanel({ order }: { order: OrderDetails }) {
  const { t } = useTranslation(['storefront', 'common'])
  const Icon = statusIcons[order.status]
  return (
    <section
      className="tracking-panel"
      aria-label={t('storefront:orders.currentStateAria')}
      data-tone={orderTones[order.status]}
      data-status={order.status}
      data-testid="order-tracking-panel"
    >
      <span className="tracking-icon">
        <Icon size={30} strokeWidth={1.7} aria-hidden="true" />
      </span>
      <div className="tracking-content">
        <div className="tracking-state" role="status" aria-live="polite" aria-atomic="true">
          <MotionStatusSwap stateKey={order.status}>
            <StatusBadge label={orderStatusLabel(order.status)} tone={orderTones[order.status]} />
            <p>{orderStatusDescription(order.status)}</p>
          </MotionStatusSwap>
        </div>
        <time dateTime={order.createdAt}>
          {t('storefront:orders.acceptedAt', { time: dateTime(order.createdAt) })}
        </time>
      </div>
      <div className="tracking-total">
        <span>{t('storefront:orders.finalTotal')}</span>
        <strong>{money(order.totalMinor, order.currency)}</strong>
      </div>
    </section>
  )
}
