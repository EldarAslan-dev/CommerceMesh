import { Boxes, CircleDollarSign, HeartPulse, Package, ReceiptText } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { LoadingState } from '@/components/ui/LoadingState'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { useServiceHealth } from '@/features/gateway/hooks/useServiceHealth'
import { dateTime, numeric } from '@/lib/format'
import { RefreshButton } from './OpsPageTools'
import './ops.css'

const serviceDescriptors = [
  { id: 'Catalog', name: 'Catalog', Icon: Package },
  { id: 'Orders', name: 'Orders', Icon: ReceiptText },
  { id: 'Inventory', name: 'Inventory', Icon: Boxes },
  { id: 'Payment', name: 'PaymentSandbox', Icon: CircleDollarSign },
] as const

export default function ServicesPage() {
  const { t } = useTranslation('operator')
  const query = useServiceHealth()
  const staleObservation = query.isPaused || query.isRefetchError
  const readyCount = query.data?.filter((item) => item.status === 'Ready').length ?? 0

  return (
    <div className="ops-view">
      <PageHeader title={t('services.title')} description={t('services.subtitle')}>
        <RefreshButton refreshing={query.isFetching} error={query.error} onRefresh={() => void query.refetch()} />
      </PageHeader>
      {query.isPending && <LoadingState />}
      {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
      {query.isPaused && <p className="ops-notice" role="status">{t('services.pausedNotice')}</p>}
      {query.data && (
        <>
          <div className="ops-observation-bar" role="status">
            <HeartPulse size={19} aria-hidden="true" />
            <span>{staleObservation ? t('services.staleObservation') : t('services.liveObservation')}</span>
            <strong>{t('services.metricReady')}: {numeric(readyCount)} / {numeric(serviceDescriptors.length)}</strong>
            <time dateTime={new Date(query.dataUpdatedAt).toISOString()}>
              {dateTime(new Date(query.dataUpdatedAt).toISOString())}
            </time>
          </div>
          {!query.data.length && (
            <EmptyState title={t('services.emptyTitle')} description={t('services.emptyDescription')} />
          )}
          <section className="ops-service-grid" aria-label={t('services.gridAria')}>
            {serviceDescriptors.map(({ id, name, Icon }) => {
              const observation = query.data.find((reading) => reading.service === id)
              const status = observation?.status
              return (
                <article className="panel ops-service-card" key={id} data-service={id} data-health={status ?? 'Unknown'}>
                  <div className="ops-service-head">
                    <span className="ops-service-icon"><Icon size={22} aria-hidden="true" /></span>
                    <StatusBadge
                      label={status === 'Ready'
                        ? t('services.statusReady')
                        : status === 'Unavailable'
                          ? t('services.statusUnavailable')
                          : t('services.statusUnknown')}
                      tone={status === 'Ready' ? 'success' : status === 'Unavailable' ? 'danger' : 'neutral'}
                    />
                  </div>
                  <h2>{name}</h2>
                  <p className="ops-muted">{t(`services.areas.${id}`)}</p>
                  <dl className="ops-key-values">
                    <div>
                      <dt>{t('services.observedAt')}</dt>
                      <dd>{observation ? <time dateTime={observation.observedAt}>{dateTime(observation.observedAt)}</time> : '—'}</dd>
                    </div>
                  </dl>
                </article>
              )
            })}
          </section>
        </>
      )}
    </div>
  )
}
