import { ArrowLeft, ArrowUpRight, CheckCircle2, ChevronDown, CircleAlert, Clock3, PackageCheck, RotateCcw, Wallet } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { Pagination } from '@/components/common/Pagination'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { LoadingState } from '@/components/ui/LoadingState'
import { MotionStatusSwap } from '@/components/ui/MotionPrimitives'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { CopyId } from '@/features/orders/operator/components/EventDetails'
import { SagaRetryForm } from '@/features/orders/operator/components/SagaRetryForm'
import { SagaTimeline } from '@/features/orders/operator/components/SagaTimeline'
import { stepLabel, stepTone } from '@/features/orders/operator/components/orderLabels'
import { useEvents, useSaga } from '@/features/orders/operator/hooks/useOperatorOrders'
import type { Saga } from '@/features/orders/operator/types/operatorOrders'
import { ApiError } from '@/lib/errors'
import { dateTime, numeric } from '@/lib/format'
import { uuid } from '@/types/api'
import { RefreshButton, useOpsPage } from './OpsPageTools'
import './ops.css'

export default function SagaDetailPage() {
  const { t } = useTranslation('operator')
  const id = uuid.safeParse(useParams().id).data
  const query = useSaga(id)
  const [acceptedId, setAcceptedId] = useState<string>()
  const [expandedIds, setExpandedIds] = useState<string>()
  const saga = query.data
  const backLink = (
    <Link className="ops-back" to="/ops/sagas">
      <ArrowLeft size={16} aria-hidden="true" /> {t('sagaDetail.back')}
    </Link>
  )

  if (!id) {
    return (
      <div className="ops-view">
        {backLink}
        <EmptyState title={t('sagaDetail.invalidIdTitle')} description={t('sagaDetail.invalidIdBody')} />
      </div>
    )
  }
  if (query.isPending) return <div className="ops-view">{backLink}<LoadingState /></div>
  if (!saga && query.error instanceof ApiError && query.error.status === 404) {
    return (
      <div className="ops-view">
        {backLink}
        <EmptyState title={t('sagaDetail.invalidIdTitle')} description={t('sagaDetail.notFoundBody')} />
      </div>
    )
  }

  return (
    <div className="ops-view">
      {backLink}
      <PageHeader title={t('sagaDetail.title')} description={t('sagaDetail.subtitle')}>
        <RefreshButton refreshing={query.isFetching} error={query.error} onRefresh={() => void query.refetch()} />
      </PageHeader>
      {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
      {query.isPaused && saga && <p className="ops-notice" role="status">{t('sagaDetail.pausedNotice')}</p>}
      {acceptedId === id && <p className="ops-success" role="status" data-testid="saga-retry-accepted">{t('sagaDetail.retryAccepted')}</p>}
      {saga && (
        <>
          <SagaSnapshot saga={saga} />
          <Link className="button secondary ops-mobile-saga-events" to={`/ops/events?orderId=${saga.orderId}`}>
            <ArrowUpRight size={16} aria-hidden="true" /> {t('sagaDetail.openInEvents')}
          </Link>
          <div className="ops-split">
            <SagaEvents saga={saga} />
            <aside className="ops-side-stack">
              <section className="panel ops-inspector" aria-labelledby="saga-ids">
                <h2 id="saga-ids">
                  <span className="ops-desktop-ids-heading">{t('sagaDetail.idsHeading')}</span>
                  <button type="button" className="ops-ids-toggle" aria-controls="saga-technical-ids"
                    aria-expanded={expandedIds === saga.orderId}
                    onClick={() => setExpandedIds(current => current === saga.orderId ? undefined : saga.orderId)}>
                    {t('sagaDetail.idsHeading')} <ChevronDown size={16} aria-hidden="true" />
                  </button>
                </h2>
                <dl className="ops-key-values" id="saga-technical-ids" data-mobile-expanded={expandedIds === saga.orderId}>
                  <div><dt>{t('sagaDetail.orderCorrelation')}</dt><dd><CopyId value={saga.orderId} label={t('sagaDetail.copyOrderAria')} /></dd></div>
                  <div><dt>{t('sagaDetail.reservationId')}</dt><dd><CopyId value={saga.reservationId} label={t('sagaDetail.copyReservationAria')} /></dd></div>
                  <div><dt>{t('sagaDetail.paymentId')}</dt><dd><CopyId value={saga.paymentId} label={t('sagaDetail.copyPaymentAria')} /></dd></div>
                  <div><dt>{t('sagaDetail.lastEventId')}</dt><dd><CopyId value={saga.lastEventId} label={t('sagaDetail.copyEventAria')} /></dd></div>
                </dl>
                <Link className="button secondary ops-desktop-saga-events" to={`/ops/events?orderId=${saga.orderId}`} data-testid="open-in-events">
                  <ArrowUpRight size={16} aria-hidden="true" /> {t('sagaDetail.openInEvents')}
                </Link>
              </section>
              {saga.step === 'Compensating' && (
                <section className="panel ops-inspector" aria-labelledby="recovery-title">
                  <h2 id="recovery-title"><RotateCcw size={18} aria-hidden="true" /> {t('sagaDetail.recoveryHeading')}</h2>
                  <p className="ops-muted">{t('sagaDetail.recoverySubtitle')}</p>
                  <SagaRetryForm
                    saga={saga}
                    refresh={() => query.refetch()}
                    canReview={!query.isFetching && !query.isError && !query.isPaused}
                    onAccepted={() => setAcceptedId(id)}
                  />
                </section>
              )}
            </aside>
          </div>
        </>
      )}
    </div>
  )
}

function stageState(saga: Saga, stage: 1 | 2 | 3 | 4): 'done' | 'active' | 'warning' | 'danger' | 'pending' {
  if (saga.step === 'Confirmed') return 'done'
  if (saga.step === 'Compensating') return stage === 4 ? 'warning' : stage === 1 && saga.reservationId ? 'done' : 'warning'
  if (saga.step === 'Failed') {
    if (stage === 4) return 'danger'
    if (stage === 1 && saga.reservationId) return 'done'
    return 'pending'
  }
  const activeStage = saga.step === 'AwaitingStock' ? 1 : saga.step === 'AwaitingPayment' ? 2 : 3
  if (stage < activeStage) return 'done'
  if (stage === activeStage) return 'active'
  return 'pending'
}

function SagaSnapshot({ saga }: { saga: Saga }) {
  const { t } = useTranslation('operator')
  const terminal = saga.step === 'Confirmed' || saga.step === 'Failed'

  return (
    <section className="panel ops-snapshot" aria-label={t('sagaDetail.snapshotAria')}>
      <ol className="ops-stage-rail" aria-hidden="true">
        <li className="ops-stage-step" data-state={stageState(saga, 1)}><PackageCheck size={15} /> {t('sagaDetail.stageReserve')}</li>
        <li className="ops-stage-step" data-state={stageState(saga, 2)}><Wallet size={15} /> {t('sagaDetail.stagePayment')}</li>
        <li className="ops-stage-step" data-state={stageState(saga, 3)}><Clock3 size={15} /> {t('sagaDetail.stageCommit')}</li>
        <li className="ops-stage-step" data-state={stageState(saga, 4)}><CheckCircle2 size={15} /> {t('sagaDetail.stageSettled')}</li>
      </ol>
      <div className="ops-snapshot-grid">
        <div className="ops-snapshot-summary">
          <p className="ops-kicker">{t('sagaDetail.currentStepKicker')}</p>
          <MotionStatusSwap stateKey={`${saga.step}-${saga.version.toString()}`}>
            <h2>{stepLabel(saga.step)}</h2>
            <StatusBadge label={t('sagaDetail.versionBadge', { version: numeric(saga.version) })} tone={stepTone(saga.step)} />
          </MotionStatusSwap>
        </div>
        <div className="ops-snapshot-block">
          <span><Clock3 size={16} aria-hidden="true" /> {t('sagaDetail.deadlineLabel')}</span>
          {terminal
            ? <strong>{t('sagaDetail.terminalDone')}</strong>
            : <strong><time dateTime={saga.deadlineAt}>{dateTime(saga.deadlineAt)}</time></strong>}
        </div>
        {saga.step === 'Compensating' && (
          <div className="ops-snapshot-block">
            <span><PackageCheck size={16} aria-hidden="true" /> {t('sagaDetail.releaseLabel')}</span>
            <strong>{saga.awaitingRelease ? t('sagaDetail.awaitingAck') : t('sagaDetail.notAwaitingAck')}</strong>
            <span><Wallet size={16} aria-hidden="true" /> {t('sagaDetail.refundLabel')}</span>
            <strong>{saga.awaitingRefund ? t('sagaDetail.awaitingAck') : t('sagaDetail.notAwaitingAck')}</strong>
          </div>
        )}
        {saga.failureCode && (
          <div className="ops-snapshot-block">
            <span><CircleAlert size={16} aria-hidden="true" /> {t('sagaDetail.failureCodeLabel')}</span>
            <strong><code>{saga.failureCode}</code></strong>
          </div>
        )}
      </div>
    </section>
  )
}

function SagaEvents({ saga }: { saga: Saga }) {
  const { t } = useTranslation('operator')
  const { page, setPage } = useOpsPage('timeline')
  const active = saga.step !== 'Confirmed' && saga.step !== 'Failed'
  const query = useEvents(page, saga.orderId, active, saga.version)

  return (
    <section className="panel ops-data-panel" aria-labelledby="recorded-timeline">
      <div className="ops-section-head">
        <div>
          <h2 id="recorded-timeline">{t('sagaDetail.timelineHeading')}</h2>
          <p className="ops-muted">{t('sagaDetail.timelineSubtitle')}</p>
        </div>
        <RefreshButton refreshing={query.isFetching} error={query.error} onRefresh={() => void query.refetch()} />
      </div>
      {query.isPending && <LoadingState />}
      {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
      {query.data && (
        <>
          {query.data.items.length
            ? <SagaTimeline rows={query.data.items} />
            : <EmptyState title={t('sagaDetail.emptyEventsTitle')} description={t('sagaDetail.emptyEventsBody')} />}
          <Pagination page={query.data.page} pageSize={query.data.pageSize} totalCount={query.data.totalCount} onPage={setPage} />
        </>
      )}
    </section>
  )
}
