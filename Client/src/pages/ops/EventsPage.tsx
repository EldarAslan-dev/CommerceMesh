import { ArrowRight, Filter, Workflow } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { PageHeader } from '@/components/common/PageHeader'
import { Pagination } from '@/components/common/Pagination'
import { EmptyState } from '@/components/ui/EmptyState'
import { Dialog } from '@/components/ui/Dialog'
import { ErrorState } from '@/components/ui/ErrorState'
import { LoadingState } from '@/components/ui/LoadingState'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { EventDetails } from '@/features/orders/operator/components/EventDetails'
import { eventLabel, eventTone } from '@/features/orders/operator/components/orderLabels'
import { useEvents } from '@/features/orders/operator/hooks/useOperatorOrders'
import { dateTime, numeric } from '@/lib/format'
import { uuid } from '@/types/api'
import { RefreshButton, useOpsPage } from './OpsPageTools'
import './ops.css'

export default function EventsPage() {
  const { t } = useTranslation('operator')
  const { page, params, setPage, setFilter } = useOpsPage()
  const orderId = uuid.safeParse(params.get('orderId')).data
  const query = useEvents(page, orderId)
  const [selectedKey, setSelectedKey] = useState('')
  const [inspectorOpen, setInspectorOpen] = useState(false)
  const detailRef = useRef<HTMLDivElement>(null)
  const validFilter = !params.get('orderId') || Boolean(orderId)
  const selected = query.data?.items.find((entry) => `${entry.orderId}:${entry.sequence}` === selectedKey) ?? query.data?.items[0]

  return (
    <div className="ops-view">
      <PageHeader title={t('events.title')} description={t('events.subtitle')}>
        <RefreshButton refreshing={query.isFetching} error={query.error} onRefresh={() => void query.refetch()} />
      </PageHeader>
      <EventFilter
        key={params.get('orderId') ?? ''}
        value={params.get('orderId') ?? ''}
        onChange={(value) => {
          setSelectedKey('')
          setFilter('orderId', value)
        }}
      />
      {query.isPending && <LoadingState />}
      {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
      {validFilter && query.data && (
        <div className="ops-split ops-events-split">
          <section className="panel ops-data-panel" aria-labelledby="events-list-title">
            <div className="ops-section-head">
              <div>
                <h2 id="events-list-title">{t('events.listHeading')} ({numeric(query.data.totalCount)})</h2>
                <p className="ops-muted">{t('events.listSubtitle')}</p>
              </div>
              <Workflow size={22} aria-hidden="true" />
            </div>
            {query.data.items.length === 0 ? (
              <EmptyState title={t('events.emptyTitle')} description={t('events.emptyDescription')} />
            ) : (
              <ul className="ops-event-list">
                {query.data.items.map((entry) => {
                  const key = `${entry.orderId}:${entry.sequence}`
                  return (
                    <li key={key}>
                      <button
                        type="button"
                        className="ops-event-row"
                        aria-pressed={entry === selected}
                        aria-controls="event-inspector"
                        onClick={event => {
                          setSelectedKey(key)
                          if (window.matchMedia('(max-width: 680px)').matches) {
                            event.currentTarget.focus({ preventScroll: true })
                            setInspectorOpen(true)
                          } else if (window.matchMedia('(max-width: 940px)').matches) {
                            requestAnimationFrame(() => detailRef.current?.focus())
                          }
                        }}
                      >
                        <StatusBadge label={t('events.sequenceLabel', { sequence: entry.sequence })} tone={eventTone(entry.type)} />
                        <span>
                          <strong>{eventLabel(entry.type)}</strong>
                          <small className="ops-muted"><code>{entry.type}</code></small>
                          <small className="ops-muted">
                            <code>{entry.correlationId.slice(0, 8)}</code> · <time dateTime={entry.createdAt}>{dateTime(entry.createdAt)}</time>
                          </small>
                        </span>
                        <ArrowRight size={16} aria-hidden="true" />
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
            <Pagination page={query.data.page} pageSize={query.data.pageSize} totalCount={query.data.totalCount} onPage={setPage} />
          </section>
          <div id="event-inspector" className="ops-desktop-inspector" tabIndex={-1} ref={detailRef}>
            <EventDetails entry={selected} />
          </div>
          {inspectorOpen && selected && (
            <Dialog title={t('events.inspectorTitle')} onClose={() => setInspectorOpen(false)} mobileSheet>
              <EventDetails entry={selected} />
            </Dialog>
          )}
        </div>
      )}
    </div>
  )
}

function EventFilter({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { t } = useTranslation('operator')
  const [draft, setDraft] = useState(value)
  const [invalid, setInvalid] = useState(Boolean(value && !uuid.safeParse(value).success))

  function submit(event: FormEvent) {
    event.preventDefault()
    const trimmed = draft.trim()
    if (trimmed && !uuid.safeParse(trimmed).success) {
      setInvalid(true)
      return
    }
    onChange(trimmed)
  }

  return (
    <form className="panel ops-filter-form" onSubmit={submit}>
      <label className="input-group ops-field" htmlFor="correlation-id">
        {t('events.correlationLabel')}
        <input
          id="correlation-id"
          className="field"
          value={draft}
          maxLength={36}
          onChange={(event) => {
            setDraft(event.target.value)
            setInvalid(false)
          }}
          spellCheck={false}
          aria-invalid={invalid}
          aria-describedby={invalid ? 'correlation-error' : undefined}
          placeholder={t('events.correlationPlaceholder')}
        />
        {invalid && <span id="correlation-error" className="ops-field-error">{t('events.correlationInvalid')}</span>}
      </label>
      <button className="button primary"><Filter size={16} aria-hidden="true" /> {t('events.filterSubmit')}</button>
      {value && (
        <button type="button" className="button secondary" onClick={() => onChange('')}>
          {t('events.clearFilter')}
        </button>
      )}
    </form>
  )
}
