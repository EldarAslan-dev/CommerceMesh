import { ArrowUpRight, ClipboardList, SlidersHorizontal } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { PageHeader } from '@/components/common/PageHeader'
import { Pagination } from '@/components/common/Pagination'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { LoadingState } from '@/components/ui/LoadingState'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { orderLabels, orderStatusSchema, orderTones, useOrders } from '@/features/orders/customer/orders'
import { dateTime, money } from '@/lib/format'
import '@/features/catalog/customer/customer.css'

export function OrdersPage() {
  const { session } = useAuth()
  const [params, setParams] = useSearchParams()
  const status = orderStatusSchema.safeParse(params.get('status')).data
  const rawPage = Number(params.get('page') ?? 1)
  const page = Number.isInteger(rawPage) && rawPage >= 1 && rawPage <= 100_000 ? rawPage : 1
  const orders = useOrders(session, status, page)

  return (
    <div className="customer-page customer-subpage">
      <PageHeader title="Sifarişlərim" description="Qəbul olunmuş sifarişləri və onların hazırkı vəziyyətini izləyin." />
      <section className="customer-panel orders-panel" aria-label="Sifariş tarixçəsi">
        <div className="customer-panel-heading orders-heading">
          <h2><ClipboardList size={21} aria-hidden="true" /> Sifariş tarixçəsi</h2>
          <label className="orders-filter"><SlidersHorizontal size={16} aria-hidden="true" /><span>Vəziyyət</span>
            <select value={status ?? ''} onChange={(event) => setParams(event.target.value ? { status: event.target.value } : {})}>
              <option value="">Hamısı</option>
              {orderStatusSchema.options.map((option) => <option key={option} value={option}>{orderLabels[option]}</option>)}
            </select>
          </label>
        </div>
        {orders.isPending && <LoadingState />}
        {orders.isError && <ErrorState error={orders.error} onRetry={() => void orders.refetch()} />}
        {orders.isFetching && !orders.isPending && <p className="customer-refresh" role="status">Siyahı yenilənir…</p>}
        {orders.data?.items.length === 0 && !orders.isError && (
          <EmptyState title={status ? 'Bu vəziyyətdə sifariş yoxdur' : 'Hələ sifarişiniz yoxdur'}>
            {status ? <button className="button secondary" type="button" onClick={() => setParams({})}>Bütün sifarişlər</button> :
              <Link className="button primary" to="/catalog">Kataloqa bax</Link>}
          </EmptyState>
        )}
        {!!orders.data?.items.length && <ul className="customer-orders">
          {orders.data.items.map((order) => (
            <li key={order.id}>
              <Link to={`/orders/${order.id}`} className="customer-order-row">
                <div><strong>Sifariş {order.id.slice(0, 8)}</strong><time dateTime={order.createdAt}>{dateTime(order.createdAt)}</time></div>
                <StatusBadge label={orderLabels[order.status]} tone={orderTones[order.status]} />
                <strong>{money(order.totalMinor, order.currency)}</strong>
                <ArrowUpRight size={18} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>}
        {orders.data && <Pagination page={page} pageSize={orders.data.pageSize} totalCount={orders.data.totalCount}
          onPage={(next) => setParams({ ...(status ? { status } : {}), ...(next === 1 ? {} : { page: String(next) }) })} />}
      </section>
    </div>
  )
}
