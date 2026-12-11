import { ArrowUpRight, GitBranch } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { Pagination } from '@/components/common/Pagination'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { LoadingState } from '@/components/ui/LoadingState'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { ArchitectureMap } from '@/features/gateway/components/ArchitectureMap'
import { statusLabel, stepLabel, stepTone } from '@/features/orders/operator/components/orderLabels'
import { useSagas } from '@/features/orders/operator/hooks/useOperatorOrders'
import { sagaStep, type Saga } from '@/features/orders/operator/types/operatorOrders'
import { dateTime, numeric } from '@/lib/format'
import { RefreshButton, useOpsPage } from './OpsPageTools'
import './ops.css'

export default function SagasPage() {
  const { t } = useTranslation('operator')
  const { page, params, setPage, setFilter } = useOpsPage()
  const state = sagaStep.safeParse(params.get('state')).data
  const query = useSagas(page, state)
  const items = query.data?.items ?? []
  const activeCount = items.filter((s) => s.step === 'AwaitingStock' || s.step === 'AwaitingPayment' || s.step === 'AwaitingCommit').length
  const compensatingCount = items.filter((s) => s.step === 'Compensating').length
  const confirmedCount = items.filter((s) => s.step === 'Confirmed').length
  const failedCount = items.filter((s) => s.step === 'Failed').length

  return (
    <div className="ops-view">
      <section className="ops-hero">
        <PageHeader title={t('sagas.title')} description={t('sagas.subtitle')} />
        <ArchitectureMap />
      </section>

      {query.data && (
        <section className="ops-metrics" aria-label={t('sagas.listHeading')}>
          <div className="ops-metric-card" data-tone="accent">
            <span className="ops-metric-label">{t('sagas.metricTotal')}</span>
            <strong className="ops-metric-value">{numeric(query.data.totalCount)}</strong>
          </div>
          <div className="ops-metric-card">
            <span className="ops-metric-label">{t('sagas.metricActivePage')}</span>
            <strong className="ops-metric-value">{numeric(activeCount)}</strong>
          </div>
          <div className="ops-metric-card" data-tone="warning">
            <span className="ops-metric-label">{t('sagas.metricCompensatingPage')}</span>
            <strong className="ops-metric-value">{numeric(compensatingCount)}</strong>
          </div>
          <div className="ops-metric-card" data-tone="success">
            <span className="ops-metric-label">{t('sagas.metricConfirmedPage')}</span>
            <strong className="ops-metric-value">{numeric(confirmedCount)}</strong>
          </div>
          <div className="ops-metric-card" data-tone="danger">
            <span className="ops-metric-label">{t('sagas.metricFailedPage')}</span>
            <strong className="ops-metric-value">{numeric(failedCount)}</strong>
          </div>
        </section>
      )}

      <section className="panel ops-data-panel" aria-labelledby="saga-list-title">
        <div className="ops-section-head">
          <div>
            <h2 id="saga-list-title">{t('sagas.listHeading')}</h2>
            <p className="ops-muted">{t('sagas.listSubtitle')}</p>
          </div>
          <RefreshButton refreshing={query.isFetching} error={query.error} onRefresh={() => void query.refetch()} />
        </div>
        <div className="toolbar ops-toolbar">
          <label className="input-group ops-field" htmlFor="saga-state">
            {t('sagas.filterLabel')}
            <select
              id="saga-state"
              className="field"
              value={state ?? ''}
              onChange={(event) => setFilter('state', event.target.value)}
            >
              <option value="">{t('sagas.filterAll')}</option>
              {sagaStep.options.map((option) => (
                <option key={option} value={option}>{stepLabel(option)}</option>
              ))}
            </select>
          </label>
        </div>
        {query.isPending && <LoadingState />}
        {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
        {query.data && (
          <>
            {query.data.items.length === 0 ? (
              <EmptyState title={t('sagas.emptyTitle')} description={t('sagas.emptyDescription')} />
            ) : (
              <SagaRows items={query.data.items} />
            )}
            <Pagination page={query.data.page} pageSize={query.data.pageSize} totalCount={query.data.totalCount} onPage={setPage} />
          </>
        )}
      </section>
    </div>
  )
}

function SagaRows({ items }: { items: Saga[] }) {
  const { t } = useTranslation('operator')
  return (
    <>
      <div className="table-wrap ops-desktop-table" tabIndex={0} role="region" aria-label={t('sagas.tableAria')}>
        <table className="data-table ops-table">
          <thead>
            <tr>
              <th scope="col">{t('sagas.colOrder')}</th>
              <th scope="col">{t('sagas.colStep')}</th>
              <th scope="col">{t('sagas.colStatus')}</th>
              <th scope="col">{t('sagas.colDeadline')}</th>
              <th scope="col">{t('sagas.colLastEvent')}</th>
              <th scope="col"><span className="sr-only">{t('sagas.colActions')}</span></th>
            </tr>
          </thead>
          <tbody>
            {items.map((saga) => (
              <tr key={saga.orderId}>
                <th scope="row">
                  <Link className="ops-row-title" to={`/ops/sagas/${saga.orderId}`} title={saga.orderId}>
                    <GitBranch size={16} aria-hidden="true" />
                    <code>{saga.orderId.slice(0, 8)}</code>
                  </Link>
                </th>
                <td><StatusBadge label={stepLabel(saga.step)} tone={stepTone(saga.step)} /></td>
                <td>{statusLabel(saga.status)}</td>
                <td>
                  {saga.step === 'Confirmed' || saga.step === 'Failed'
                    ? '—'
                    : <time dateTime={saga.deadlineAt}>{dateTime(saga.deadlineAt)}</time>}
                </td>
                <td><code title={saga.lastEventId ?? undefined}>{saga.lastEventId?.slice(0, 8) ?? '—'}</code></td>
                <td>
                  <Link
                    className="ops-icon-button"
                    to={`/ops/sagas/${saga.orderId}`}
                    data-testid={`open-saga-${saga.orderId}`}
                    aria-label={t('sagas.openDetailsAria', { id: saga.orderId })}
                  >
                    <ArrowUpRight size={18} aria-hidden="true" />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="ops-mobile-cards" aria-label={t('sagas.listAria')}>
        {items.map((saga) => (
          <li key={saga.orderId}>
            <Link className="ops-mobile-card" to={`/ops/sagas/${saga.orderId}`} title={saga.orderId}>
              <div className="ops-mobile-card-head">
                <span className="ops-row-title"><GitBranch size={16} aria-hidden="true" /><code>{saga.orderId.slice(0, 8)}</code></span>
                <StatusBadge label={stepLabel(saga.step)} tone={stepTone(saga.step)} />
              </div>
              <div className="ops-mobile-card-meta">
                <div><span>{t('sagas.colStatus')}</span><strong>{statusLabel(saga.status)}</strong></div>
                <div><span>{t('sagas.colLastEvent')}</span><code>{saga.lastEventId?.slice(0, 8) ?? '—'}</code></div>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
