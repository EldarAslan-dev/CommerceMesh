import { Boxes, CircleDollarSign, HeartPulse, Package, ReceiptText } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { LoadingState } from '@/components/ui/LoadingState'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { useServiceHealth } from '@/features/gateway/hooks/useServiceHealth'
import { dateTime } from '@/lib/format'
import { RefreshButton } from './OpsPageTools'
import './ops.css'

const services = [
  { id: 'Catalog', name: 'Catalog', area: 'Məhsul kataloqu və qiymətlər', Icon: Package },
  { id: 'Orders', name: 'Orders', area: 'Sifarişlər və saga koordinasiyası', Icon: ReceiptText },
  { id: 'Inventory', name: 'Inventory', area: 'Stok və reservasiyalar', Icon: Boxes },
  { id: 'Payment', name: 'PaymentSandbox', area: 'Sınaq ödənişləri və geri qaytarma', Icon: CircleDollarSign },
] as const

export default function ServicesPage() {
  const query = useServiceHealth()
  const staleObservation = query.isPaused || query.isRefetchError

  return <div className="ops-view">
    <PageHeader title="Xidmətlərin vəziyyəti" description="Gateway vasitəsilə hər xidmətin son hazırlıq yoxlamasına baxın.">
      <RefreshButton refreshing={query.isFetching} error={query.error} onRefresh={() => void query.refetch()} />
    </PageHeader>
    {query.isPending && <LoadingState />}
    {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
    {query.isPaused && <p className="ops-notice" role="status">Bağlantı gözlənilir.</p>}
    {query.data && <>
      <div className="ops-observation-bar" role="status">
        <HeartPulse size={19} aria-hidden="true" />
        <span>{staleObservation ? 'Əvvəlki müşahidə göstərilir' : 'Gateway müşahidəsi'}</span>
        <time dateTime={new Date(query.dataUpdatedAt).toISOString()}>{dateTime(new Date(query.dataUpdatedAt).toISOString())}</time>
      </div>
      {!query.data.length && <EmptyState title="Müşahidə yoxdur" description="Gateway hələ bir hazırlıq müşahidəsi qaytarmayıb." />}
      <section className="ops-service-grid" aria-label="Xidmətlər">
        {services.map(({ id, name, area, Icon }) => {
          const observation = query.data.find((reading) => reading.service === id)
          const status = observation?.status
          return <article className="panel ops-service-card" key={id}>
            <div className="ops-service-head"><span className="ops-service-icon"><Icon size={23} aria-hidden="true" /></span>
              <StatusBadge label={status === 'Ready' ? 'Hazır' : status === 'Unavailable' ? 'Əlçatmaz' : 'Məlum deyil'}
                tone={status === 'Ready' ? 'success' : status === 'Unavailable' ? 'danger' : 'neutral'} />
            </div>
            <h2>{name}</h2><p className="ops-muted">{area}</p>
            <dl className="ops-key-values">
              <div><dt>Müşahidə vaxtı</dt><dd>{observation ? <time dateTime={observation.observedAt}>{dateTime(observation.observedAt)}</time> : '—'}</dd></div>
            </dl>
          </article>
        })}
      </section>
    </>}
  </div>
}
