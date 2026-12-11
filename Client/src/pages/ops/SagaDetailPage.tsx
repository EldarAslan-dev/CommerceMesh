import { ArrowLeft, ArrowUpRight, CircleAlert, Clock3, PackageCheck, RotateCcw, Wallet } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { useState } from 'react'
import { PageHeader } from '@/components/common/PageHeader'
import { Pagination } from '@/components/common/Pagination'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { LoadingState } from '@/components/ui/LoadingState'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { CopyId } from '@/features/orders/operator/components/EventDetails'
import { SagaRetryForm } from '@/features/orders/operator/components/SagaRetryForm'
import { SagaTimeline } from '@/features/orders/operator/components/SagaTimeline'
import { stepLabels, stepTone } from '@/features/orders/operator/components/orderLabels'
import { useEvents, useSaga } from '@/features/orders/operator/hooks/useOperatorOrders'
import type { Saga } from '@/features/orders/operator/types/operatorOrders'
import { ApiError } from '@/lib/errors'
import { dateTime, numeric } from '@/lib/format'
import { uuid } from '@/types/api'
import { RefreshButton, useOpsPage } from './OpsPageTools'
import './ops.css'

export default function SagaDetailPage() {
  const id = uuid.safeParse(useParams().id).data
  const query = useSaga(id)
  const [acceptedId, setAcceptedId] = useState<string>()
  const saga = query.data
  const title = <Link className="ops-back" to="/ops/sagas"><ArrowLeft size={16} /> Saga nəzarətinə qayıt</Link>
  if (!id) return <div className="ops-view">{title}<EmptyState title="Saga tapılmadı" description="Sifariş ID-si etibarsızdır." /></div>
  if (query.isPending) return <div className="ops-view">{title}<LoadingState /></div>
  if (!saga && query.error instanceof ApiError && query.error.status === 404) {
    return <div className="ops-view">{title}<EmptyState title="Saga tapılmadı" description="Bu ID ilə sifariş axını qeydə alınmayıb." /></div>
  }

  return <div className="ops-view">
    {title}
    <PageHeader title="Saga detalları" description="Cari mərhələ, kompensasiya təsdiqləri və hadisələrin ardıcıllığı.">
      <RefreshButton refreshing={query.isFetching} error={query.error} onRefresh={() => void query.refetch()} />
    </PageHeader>
    {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
    {query.isPaused && saga && <p className="ops-notice" role="status">Bağlantı gözlənilir. Son alınan məlumat göstərilir.</p>}
    {acceptedId === id && <p className="ops-success" role="status">Təkrar icra sorğusu qəbul edildi.</p>}
    {saga && <>
      <SagaSnapshot saga={saga} />
      <div className="ops-split">
        <SagaEvents saga={saga} />
        <aside className="ops-side-stack">
          <section className="panel ops-inspector" aria-labelledby="saga-ids">
            <h2 id="saga-ids">Diaqnostika ID-ləri</h2>
            <dl className="ops-key-values">
              <div><dt>Sifariş / korrelyasiya</dt><dd><CopyId value={saga.orderId} label="Sifariş ID-sini kopyala" /></dd></div>
              <div><dt>Rezervasiya</dt><dd><CopyId value={saga.reservationId} label="Rezervasiya ID-sini kopyala" /></dd></div>
              <div><dt>Sınaq ödənişi</dt><dd><CopyId value={saga.paymentId} label="Ödəniş ID-sini kopyala" /></dd></div>
              <div><dt>Son hadisə</dt><dd><CopyId value={saga.lastEventId} label="Son hadisə ID-sini kopyala" /></dd></div>
            </dl>
            <Link className="button secondary" to={`/ops/events?orderId=${saga.orderId}`}><ArrowUpRight size={16} /> Jurnalda aç</Link>
          </section>
          {saga.step === 'Compensating' && <section className="panel ops-inspector" aria-labelledby="recovery-title">
            <h2 id="recovery-title"><RotateCcw size={18} /> Bərpa əməliyyatı</h2>
            <p className="ops-muted">Yalnız tamamlanmamış kompensasiya addımları üçün.</p>
            <SagaRetryForm saga={saga} refresh={() => query.refetch()} canReview={!query.isFetching && !query.isError && !query.isPaused}
              onAccepted={() => setAcceptedId(id)} />
          </section>}
        </aside>
      </div>
    </>}
  </div>
}

function SagaSnapshot({ saga }: { saga: Saga }) {
  const terminal = saga.step === 'Confirmed' || saga.step === 'Failed'

  return <section className="panel ops-snapshot" aria-label="Cari saga vəziyyəti">
    <div className="ops-snapshot-summary">
      <p className="ops-kicker">Cari mərhələ</p>
      <h2>{stepLabels[saga.step]}</h2>
      <StatusBadge label={`Versiya ${numeric(saga.version)}`} tone={stepTone(saga.step)} />
    </div>
    <div className="ops-snapshot-block">
      <span><Clock3 size={17} /> Son müddət</span>
      {terminal ? <strong>Axın yekunlaşıb</strong> : <strong><time dateTime={saga.deadlineAt}>{dateTime(saga.deadlineAt)}</time></strong>}
    </div>
    {saga.step === 'Compensating' && <div className="ops-snapshot-block">
      <span><PackageCheck size={17} /> Stokun qaytarılması</span>
      <strong>{saga.awaitingRelease ? 'Təsdiq gözlənilir' : 'Gözlənilmir'}</strong>
      <span><Wallet size={17} /> Ödənişin qaytarılması</span>
      <strong>{saga.awaitingRefund ? 'Təsdiq gözlənilir' : 'Gözlənilmir'}</strong>
    </div>}
    {saga.failureCode && <div className="ops-snapshot-block">
      <span><CircleAlert size={17} /> Səbəb kodu</span>
      <strong><code>{saga.failureCode}</code></strong>
    </div>}
  </section>
}

function SagaEvents({ saga }: { saga: Saga }) {
  const { page, setPage } = useOpsPage('timeline')
  const active = saga.step !== 'Confirmed' && saga.step !== 'Failed'
  const query = useEvents(page, saga.orderId, active, saga.version)

  return <section className="panel ops-data-panel" aria-labelledby="recorded-timeline">
    <div className="ops-section-head">
      <div><h2 id="recorded-timeline">Hadisələrin zaman xətti</h2><p className="ops-muted">Qeydə alınmış hadisələr · ən yenidən ən köhnəyə</p></div>
      <RefreshButton refreshing={query.isFetching} error={query.error} onRefresh={() => void query.refetch()} />
    </div>
    {query.isPending && <LoadingState />}
    {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
    {query.data && <>
      {query.data.items.length ? <SagaTimeline rows={query.data.items} /> : <EmptyState title="Hadisə tapılmadı" description="Yeni hadisələr qeydə alındıqca burada görünəcək." />}
      <Pagination page={query.data.page} pageSize={query.data.pageSize} totalCount={query.data.totalCount} onPage={setPage} />
    </>}
  </section>
}
