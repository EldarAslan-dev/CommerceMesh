import { Check, CircleAlert, Clock3, GitCommitHorizontal } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { dateTime } from '@/lib/format'
import type { EventEntry } from '../types/operatorOrders'
import { eventLabel, eventTone } from './orderLabels'

export function SagaTimeline({ rows }: { rows: EventEntry[] }) {
  const { t } = useTranslation('operator')
  return (
    <ol className="ops-timeline" aria-label={t('sagaDetail.timelineAria')}>
      {rows.map((entry) => {
        const tone = eventTone(entry.type)
        const Icon = tone === 'success' ? Check : tone === 'danger' ? CircleAlert : tone === 'warning' ? Clock3 : GitCommitHorizontal
        return (
          <li key={entry.sequence}>
            <span className={`ops-timeline-dot tone-${tone}`}><Icon size={16} aria-hidden="true" /></span>
            <div>
              <h3>{eventLabel(entry.type)}</h3>
              <p><code>{entry.type}</code>{entry.reason ? ` · ${entry.reason}` : ''}</p>
            </div>
            <span className="ops-timeline-sequence">
              <time dateTime={entry.createdAt}>{dateTime(entry.createdAt)}</time>
              <small>{t('events.sequenceLabel', { sequence: entry.sequence })}</small>
            </span>
          </li>
        )
      })}
    </ol>
  )
}
