import { ArrowDownLeft, ArrowDownUp, Check, CircleAlert, Clock3, PackageCheck, RotateCcw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { dateTime } from '@/lib/format'
import { describeSagaEvent, type TimelineEntry } from './orders'

function eventMarker(type: string) {
  if (type === 'ReservationCommitted') return { Icon: Check, tone: 'success' }
  if (type === 'StockReserved') return { Icon: PackageCheck, tone: 'active' }
  if (type.includes('Failed') || type.includes('Rejected')) return { Icon: CircleAlert, tone: 'danger' }
  if (type === 'CompensationStarted' || type.includes('Retry')) return { Icon: RotateCcw, tone: 'warning' }
  if (type === 'ReservationReleased' || type === 'PaymentRefunded') return { Icon: ArrowDownLeft, tone: 'success' }
  if (type === 'OrderCreated') return { Icon: Clock3, tone: 'active' }
  return { Icon: ArrowDownUp, tone: 'neutral' }
}

export function OrderTimeline({ entries }: { entries: TimelineEntry[] }) {
  useTranslation('common')
  return (
    <ol className="customer-timeline">
      {entries.map((entry) => {
        const { Icon, tone } = eventMarker(entry.type)
        return (
          <li key={entry.sequence}>
            <span className="timeline-marker" data-tone={tone}>
              <Icon size={16} aria-hidden="true" />
            </span>
            <div className="timeline-content">
              <strong>{describeSagaEvent(entry.type)}</strong>
              <span className="customer-identifier" aria-hidden="true">{entry.type}</span>
            </div>
            <time dateTime={entry.createdAt}>{dateTime(entry.createdAt)}</time>
          </li>
        )
      })}
    </ol>
  )
}
