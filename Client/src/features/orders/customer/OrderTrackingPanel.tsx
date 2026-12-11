import { BadgeCheck, CircleAlert, Clock3, CreditCard, PackageCheck, RotateCcw } from 'lucide-react'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { dateTime, money } from '@/lib/format'
import { type OrderDetails, orderDescriptions, orderLabels, orderTones } from './orders'

const statusIcons = { Pending: Clock3, StockReserved: PackageCheck, Paid: CreditCard, Confirmed: BadgeCheck, Compensating: RotateCcw, Failed: CircleAlert }

export function OrderTrackingPanel({ order }: { order: OrderDetails }) {
  const Icon = statusIcons[order.status]
  return (
    <section className="tracking-panel" aria-label="Sifarişin hazırkı vəziyyəti" data-tone={orderTones[order.status]}>
      <span className="tracking-icon"><Icon size={32} strokeWidth={1.65} aria-hidden="true" /></span>
      <div className="tracking-content">
        <div className="tracking-state" role="status" aria-atomic="true">
          <StatusBadge label={orderLabels[order.status]} tone={orderTones[order.status]} />
          <p>{orderDescriptions[order.status]}</p>
        </div>
        <time dateTime={order.createdAt}>Qəbul edildi · {dateTime(order.createdAt)}</time>
      </div>
      <div className="tracking-total"><span>Yekun məbləğ</span><strong>{money(order.totalMinor, order.currency)}</strong></div>
    </section>
  )
}
