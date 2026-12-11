import { ArrowUpRight, GitBranch } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { Pagination } from '@/components/common/Pagination'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { LoadingState } from '@/components/ui/LoadingState'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { ArchitectureMap } from '@/features/gateway/components/ArchitectureMap'
import { stepLabels, statusLabels, stepTone } from '@/features/orders/operator/components/orderLabels'
import { useSagas } from '@/features/orders/operator/hooks/useOperatorOrders'
import { sagaStep, type Saga } from '@/features/orders/operator/types/operatorOrders'
import { dateTime } from '@/lib/format'
import { RefreshButton, useOpsPage } from './OpsPageTools'
import './ops.css'

export default function SagasPage() {
  const { page, params, setPage, setFilter } = useOpsPage()
  const state = sagaStep.safeParse(params.get('state')).data
  const query = useSagas(page, state)

  return <div className="ops-view">
    <section className="ops-hero">
      <PageHeader title="Saga nəzarəti" description="Sifarişin stok, sınaq ödənişi və kompensasiya mərhələlərini izləyin." />
      <ArchitectureMap />
    </section>
    <section className="panel ops-data-panel" aria-labelledby="saga-list-title">
      <div className="ops-section-head">
        <div><h2 id="saga-list-title">Sifariş axınları</h2><p className="ops-muted">Orders xidmətinin saxladığı cari mərhələlər</p></div>
        <RefreshButton refreshing={query.isFetching} error={query.error} onRefresh={() => void query.refetch()} />
      </div>
      <div className="toolbar ops-toolbar">
        <label className="input-group ops-field" htmlFor="saga-state">Mərhələ
          <select id="saga-state" className="field" value={state ?? ''} onChange={(event) => setFilter('state', event.target.value)}>
            <option value="">Bütün mərhələlər</option>
            {sagaStep.options.map((option) => <option key={option} value={option}>{stepLabels[option]}</option>)}
          </select>
        </label>
      </div>
      {query.isPending && <LoadingState />}
      {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
      {query.data && (
        <>
          {query.data.items.length === 0 ? <EmptyState title="Saga tapılmadı" description="Başqa mərhələ seçin və ya yeni sifariş yaradıldıqda siyahını yeniləyin." /> :
            <SagaRows items={query.data.items} />}
          <Pagination page={query.data.page} pageSize={query.data.pageSize} totalCount={query.data.totalCount} onPage={setPage} />
        </>
      )}
    </section>
  </div>
}

function SagaRows({ items }: { items: Saga[] }) {
  return <>
    <div className="table-wrap ops-saga-table" tabIndex={0} role="region" aria-label="Sifariş axınları cədvəli">
      <table className="data-table ops-table">
        <thead><tr><th scope="col">Sifariş</th><th scope="col">Mərhələ</th><th scope="col">Sifariş vəziyyəti</th><th scope="col">Mərhələnin son vaxtı</th><th scope="col">Son hadisə</th><th scope="col"><span className="sr-only">Detallar</span></th></tr></thead>
        <tbody>{items.map((saga) => (
          <tr key={saga.orderId}>
            <th scope="row"><Link className="ops-row-title" to={`/ops/sagas/${saga.orderId}`} title={saga.orderId}><GitBranch size={16} aria-hidden="true" /><code>{saga.orderId.slice(0, 8)}</code></Link></th>
            <td><StatusBadge label={stepLabels[saga.step]} tone={stepTone(saga.step)} /></td>
            <td>{statusLabels[saga.status]}</td>
            <td>{saga.step === 'Confirmed' || saga.step === 'Failed' ? '—' : <time dateTime={saga.deadlineAt}>{dateTime(saga.deadlineAt)}</time>}</td>
            <td><code title={saga.lastEventId ?? undefined}>{saga.lastEventId?.slice(0, 8) ?? '—'}</code></td>
            <td><Link className="ops-icon-button" to={`/ops/sagas/${saga.orderId}`} aria-label={`${saga.orderId} detallarını aç`}><ArrowUpRight size={18} /></Link></td>
          </tr>
        ))}</tbody>
      </table>
    </div>
    <ul className="ops-saga-cards" aria-label="Sifariş axınları">
      {items.map((saga) => <li key={saga.orderId}>
        <Link className="ops-saga-card" to={`/ops/sagas/${saga.orderId}`} title={saga.orderId}>
          <span className="ops-row-title"><GitBranch size={16} aria-hidden="true" /><code>{saga.orderId.slice(0, 8)}</code></span>
          <StatusBadge label={stepLabels[saga.step]} tone={stepTone(saga.step)} />
          <ArrowUpRight size={17} aria-hidden="true" />
        </Link>
      </li>)}
    </ul>
  </>
}
