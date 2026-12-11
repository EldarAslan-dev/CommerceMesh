import { ArrowDownLeft, ArrowDownUp, Check, CircleAlert, Clock3, PackageCheck, RotateCcw } from 'lucide-react'
import { dateTime } from '@/lib/format'
import type { TimelineEntry } from './orders'

const eventLabels: Record<string, string> = {
  OrderCreated: 'Sifariş qəbul edildi',
  StockReserved: 'Stok ayrıldı',
  StockRejected: 'Stok kifayət etmədi',
  PaymentSucceeded: 'Sınaq ödənişi tamamlandı',
  PaymentFailed: 'Sınaq ödənişi rədd edildi',
  ReservationCommitted: 'Anbar rezervi təsdiqlədi',
  ReservationCommitRejected: 'Anbar rezervi təsdiqləmədi',
  ReservationReleased: 'Anbar rezervi geri qaytardı',
  CompensationStarted: 'Kompensasiya başladı',
  PaymentRefunded: 'Ödənişi geri qaytarma əməliyyatı təsdiqləndi',
  StepRetried: 'Mərhələ yenidən cəhd edildi',
  OperatorRetry: 'Operator yenidən cəhd etdi',
  CompensationRetryExhausted: 'Kompensasiya əlavə müdaxilə gözləyir',
  RejectedDeferredEvent: 'Təxirə salınmış hadisə rədd edildi',
}

function describeEvent(type: string): string {
  if (type.startsWith('Deferred:')) return `Təxirə salındı · ${describeEvent(type.slice(9))}`
  if (type.startsWith('Late:')) return `Gecikmiş hadisə · ${describeEvent(type.slice(5))}`
  return Object.hasOwn(eventLabels, type) ? eventLabels[type] : type
}

function eventMarker(type: string) {
  if (type === 'ReservationCommitted') return { Icon: Check, tone: 'success' }
  if (type === 'StockReserved') return { Icon: PackageCheck, tone: 'active' }
  if (type.includes('Failed') || type.includes('Rejected')) return { Icon: CircleAlert, tone: 'danger' }
  if (type === 'CompensationStarted' || type.includes('Retry')) return { Icon: RotateCcw, tone: 'warning' }
  if (type === 'ReservationReleased' || type === 'PaymentRefunded') return { Icon: ArrowDownLeft, tone: 'active' }
  if (type === 'OrderCreated') return { Icon: Clock3, tone: 'active' }
  return { Icon: ArrowDownUp, tone: 'neutral' }
}

export function OrderTimeline({ entries }: { entries: TimelineEntry[] }) {
  return (
    <ol className="customer-timeline">
      {entries.map((entry) => {
        const { Icon, tone } = eventMarker(entry.type)
        return (
          <li key={entry.sequence}>
            <span className="timeline-marker" data-tone={tone}><Icon size={17} aria-hidden="true" /></span>
            <div className="timeline-content"><strong>{describeEvent(entry.type)}</strong>
              <span className="customer-identifier" aria-hidden="true">{entry.type}</span>
            </div>
            <time dateTime={entry.createdAt}>{dateTime(entry.createdAt)}</time>
          </li>
        )
      })}
    </ol>
  )
}
