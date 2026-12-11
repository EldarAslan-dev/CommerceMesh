import { useState } from 'react'
import { Check, Copy, CornerDownRight, History } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { MotionStatusSwap } from '@/components/ui/MotionPrimitives'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { dateTime } from '@/lib/format'
import type { EventEntry } from '../types/operatorOrders'
import { eventLabel, eventTone } from './orderLabels'

export function CopyId({ value, label }: { value?: string | null; label: string }) {
  const { t } = useTranslation('operator')
  const [result, setResult] = useState<{ value: string; succeeded: boolean }>()
  const copied = result?.value === value && result?.succeeded
  const failed = result?.value === value && !result?.succeeded

  async function copy(id: string) {
    try {
      await navigator.clipboard.writeText(id)
      setResult({ value: id, succeeded: true })
    } catch {
      setResult({ value: id, succeeded: false })
    }
  }

  if (!value) return <span className="ops-muted">—</span>

  return (
    <span className="ops-copy">
      <code>{value}</code>
      <button className="ops-icon-button" type="button" title={label} aria-label={label} onClick={() => void copy(value)}>
        {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
      </button>
      <span className="sr-only" role="status">
        {copied ? t('events.copied') : failed ? t('events.copyFailed') : ''}
      </span>
    </span>
  )
}

export function EventDetails({ entry }: { entry?: EventEntry }) {
  const { t } = useTranslation('operator')
  if (!entry) {
    return (
      <aside className="panel ops-inspector ops-inspector-empty">
        <History size={24} aria-hidden="true" />
        <h2>{t('events.inspectorTitle')}</h2>
        <p>{t('events.inspectorEmpty')}</p>
      </aside>
    )
  }

  return (
    <aside className="panel ops-inspector" aria-label={t('events.inspectorTitle')}>
      <MotionStatusSwap stateKey={`${entry.orderId}:${entry.sequence}`}>
        <div className="ops-panel-head">
          <StatusBadge label={t('events.sequenceLabel', { sequence: entry.sequence })} tone={eventTone(entry.type)} />
          <h2>{eventLabel(entry.type)}</h2>
          <p className="ops-muted"><code>{entry.type}</code></p>
        </div>
        <dl className="ops-key-values">
          <div>
            <dt>{t('events.recordedAt')}</dt>
            <dd><time dateTime={entry.createdAt}>{dateTime(entry.createdAt)}</time></dd>
          </div>
          <div>
            <dt>{t('events.orderId')}</dt>
            <dd><CopyId value={entry.orderId} label={t('sagaDetail.copyOrderAria')} /></dd>
          </div>
          <div>
            <dt>{t('events.correlationId')}</dt>
            <dd><CopyId value={entry.correlationId} label={t('events.copyCorrelationAria')} /></dd>
          </div>
          <div>
            <dt>{t('events.eventId')}</dt>
            <dd><CopyId value={entry.eventId} label={t('events.copyEventIdAria')} /></dd>
          </div>
          {entry.reason && (
            <div>
              <dt>{t('events.recordedReason')}</dt>
              <dd className="ops-reason">{entry.reason}</dd>
            </div>
          )}
        </dl>
        <Link className="button secondary" to={`/ops/sagas/${entry.orderId}`} style={{ marginTop: 12 }}>
          <CornerDownRight size={16} aria-hidden="true" /> {t('events.openSagaDetail')}
        </Link>
      </MotionStatusSwap>
    </aside>
  )
}
