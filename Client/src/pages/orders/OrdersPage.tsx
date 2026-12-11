import { ArrowUpRight, ClipboardList, SlidersHorizontal } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { PageHeader } from '@/components/common/PageHeader'
import { Pagination } from '@/components/common/Pagination'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { LoadingState } from '@/components/ui/LoadingState'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { orderStatusLabel, orderStatusSchema, orderTones, useOrders } from '@/features/orders/customer/orders'
import { dateTime, money } from '@/lib/format'
import '@/features/catalog/customer/customer.css'

export function OrdersPage() {
  const { t } = useTranslation(['storefront', 'common'])
  const { session } = useAuth()
  const [params, setParams] = useSearchParams()
  const status = orderStatusSchema.safeParse(params.get('status')).data
  const rawPage = Number(params.get('page') ?? 1)
  const page = Number.isInteger(rawPage) && rawPage >= 1 && rawPage <= 100_000 ? rawPage : 1
  const orders = useOrders(session, status, page)

  return (
    <div className="customer-page customer-subpage">
      <PageHeader title={t('storefront:orders.title')} description={t('storefront:orders.subtitle')} />
      <section className="customer-panel orders-panel" aria-label={t('storefront:orders.historyHeading')}>
        <div className="customer-panel-heading orders-heading">
          <h2><ClipboardList size={20} aria-hidden="true" /> {t('storefront:orders.historyHeading')}</h2>
          <label className="orders-filter">
            <SlidersHorizontal size={16} aria-hidden="true" />
            <span>{t('storefront:orders.filterLabel')}</span>
            <select value={status ?? ''} onChange={(event) => setParams(event.target.value ? { status: event.target.value } : {})}>
              <option value="">{t('storefront:orders.filterAll')}</option>
              {orderStatusSchema.options.map((option) => (
                <option key={option} value={option}>{orderStatusLabel(option)}</option>
              ))}
            </select>
          </label>
        </div>
        {orders.isPending && <LoadingState />}
        {orders.isError && <ErrorState error={orders.error} onRetry={() => void orders.refetch()} />}
        {orders.isFetching && !orders.isPending && (
          <p className="customer-refresh" role="status">{t('storefront:orders.refreshing')}</p>
        )}
        {orders.data?.items.length === 0 && !orders.isError && (
          <EmptyState title={status ? t('storefront:orders.emptyFiltered') : t('storefront:orders.emptyAll')}>
            {status ? (
              <button className="button secondary" type="button" onClick={() => setParams({})}>
                {t('storefront:orders.showAll')}
              </button>
            ) : (
              <Link className="button primary" to="/catalog">{t('storefront:home.ctaCatalog')}</Link>
            )}
          </EmptyState>
        )}
        {!!orders.data?.items.length && (
          <ul className="customer-orders">
            {orders.data.items.map((order) => (
              <li key={order.id}>
                <Link to={`/orders/${order.id}`} className="customer-order-row" data-status={order.status}>
                  <div>
                    <strong>{t('storefront:orders.orderShort', { id: order.id.slice(0, 8) })}</strong>
                    <time dateTime={order.createdAt}>{dateTime(order.createdAt)}</time>
                  </div>
                  <StatusBadge label={orderStatusLabel(order.status)} tone={orderTones[order.status]} />
                  <strong>{money(order.totalMinor, order.currency)}</strong>
                  <ArrowUpRight size={18} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {orders.data && (
          <Pagination
            page={page}
            pageSize={orders.data.pageSize}
            totalCount={orders.data.totalCount}
            onPage={(next) => setParams({ ...(status ? { status } : {}), ...(next === 1 ? {} : { page: String(next) }) })}
          />
        )}
      </section>
    </div>
  )
}
