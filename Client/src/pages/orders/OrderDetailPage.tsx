import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, History, Package, RotateCcw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { PageHeader } from '@/components/common/PageHeader'
import { Pagination } from '@/components/common/Pagination'
import { Dialog } from '@/components/ui/Dialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { LoadingState } from '@/components/ui/LoadingState'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { OrderTimeline } from '@/features/orders/customer/OrderTimeline'
import { OrderTrackingPanel } from '@/features/orders/customer/OrderTrackingPanel'
import { terminal, useOrder, useOrderTimeline } from '@/features/orders/customer/orders'
import { ApiError } from '@/lib/errors'
import { money } from '@/lib/format'
import { useCart } from '@/stores/cart'
import { uuid } from '@/types/api'
import '@/features/catalog/customer/customer.css'

export function OrderDetailPage() {
  const { id: rawId } = useParams()
  const id = uuid.safeParse(rawId).data
  const { session } = useAuth()
  const [params, setParams] = useSearchParams()
  const rawPage = Number(params.get('page') ?? 1)
  const page = Number.isInteger(rawPage) && rawPage >= 1 && rawPage <= 100_000 ? rawPage : 1
  const [retryOpen, setRetryOpen] = useState(false)
  const replaceCart = useCart((store) => store.replace)
  const cartHasLines = useCart((store) => store.lines.length > 0)
  const order = useOrder(session, id)
  const status = order.data?.status
  const events = useOrderTimeline(session, id, page, status)
  const client = useQueryClient()
  const navigate = useNavigate()

  useEffect(() => {
    if (terminal(status) && id && session) {
      // Son vəziyyət ilə yekun hadisə eyni tranzaksiyada yazılır.
      void client.invalidateQueries({ queryKey: ['private', session.user.id, 'orderTimeline', id] })
    }
  }, [client, id, session, status])

  const notFound = !id || (order.error instanceof ApiError && order.error.status === 404)

  return (
    <div className="customer-page customer-subpage">
      <Link className="customer-back" to="/orders"><ArrowLeft size={16} aria-hidden="true" /> Sifarişlərimə qayıt</Link>
      <PageHeader title="Sifarişin izlənməsi" description={order.data ? `Sifariş ${order.data.id}` : undefined} />
      {notFound ? <EmptyState title="Sifariş tapılmadı"><Link className="button secondary" to="/orders">Sifarişlərim</Link></EmptyState> : (
        <>
          {order.isPending && <LoadingState />}
          {order.isError && <ErrorState error={order.error} onRetry={() => void order.refetch()} />}
          {order.data && (
            <>
              <OrderTrackingPanel order={order.data} />
              {(order.isError || order.isPaused) && <p className="checkout-notice">Son məlum vəziyyət göstərilir. Cari vəziyyət yenilənməyib.</p>}
              <div className="customer-split tracking-layout">
                <section className="customer-panel" aria-labelledby="order-timeline-heading">
                  <div className="customer-panel-heading orders-heading">
                    <h2 id="order-timeline-heading"><History size={21} aria-hidden="true" /> Hadisələr</h2>
                    {!terminal(status) && <span className="tracking-refresh">
                      <RotateCcw size={15} aria-hidden="true" /> {order.isPaused || events.isPaused ? 'Bağlantı gözlənilir' : 'Avtomatik yenilənir'}
                    </span>}
                  </div>
                  {events.isPending && <LoadingState />}
                  {events.isError && <ErrorState error={events.error} onRetry={() => void events.refetch()} />}
                  {events.data?.items.length === 0 && !events.isError && <EmptyState title="Bu səhifədə hadisə yoxdur" />}
                  {!!events.data?.items.length && <OrderTimeline entries={events.data.items} />}
                  {events.data && <Pagination page={page} pageSize={events.data.pageSize} totalCount={events.data.totalCount}
                    onPage={(next) => setParams(next === 1 ? {} : { page: String(next) })} />}
                </section>
                <section className="customer-panel order-line-panel" aria-labelledby="order-lines-heading">
                  <div className="customer-panel-heading"><h2 id="order-lines-heading"><Package size={21} aria-hidden="true" /> Məhsullar</h2></div>
                  <ul className="order-line-list">
                    {order.data.lines.map((line) => (
                      <li key={line.productId}><div><strong>{line.nameSnapshot}</strong><small>{line.quantity} × {money(line.unitPriceMinor, order.data?.currency)}</small></div>
                        <b>{money(line.lineTotalMinor, order.data?.currency)}</b></li>
                    ))}
                  </ul>
                  {status === 'Failed' && <button className="button secondary order-retry" type="button" onClick={() => setRetryOpen(true)}>
                    <RotateCcw size={16} aria-hidden="true" /> Yeni sifariş hazırla
                  </button>}
                </section>
              </div>
            </>
          )}
        </>
      )}
      {retryOpen && order.data && (
        <Dialog title="Yeni sifariş hazırla" onClose={() => setRetryOpen(false)}>
          <p>Əvvəlki sifarişin məhsullarını cari qiymətlərlə yoxlayacaqsınız. Yeni sifariş yalnız ayrıca göndərildikdə açılır.</p>
          {cartHasLines && <p>Səbətdəki cari məhsullar bu sifarişin məhsulları ilə əvəzlənəcək.</p>}
          <div className="customer-dialog-actions">
            <button className="button secondary" type="button" onClick={() => setRetryOpen(false)}>Ləğv et</button>
            <button className="button primary" type="button" onClick={() => {
              if (!order.data) return
              replaceCart(order.data.lines.map(({ productId, quantity }) => ({ productId, quantity })))
              void navigate('/cart')
            }}>Səbətə keç</button>
          </div>
        </Dialog>
      )}
    </div>
  )
}
