import { ArrowLeft, ArrowRight, ShoppingBag } from 'lucide-react'
import { Link } from 'react-router'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { LoadingState } from '@/components/ui/LoadingState'
import { CartItem } from '@/features/catalog/customer/CartItem'
import { CartSummary } from '@/features/catalog/customer/CartSummary'
import { useCartReview } from '@/features/catalog/customer/useCartReview'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { useCart } from '@/stores/cart'
import '@/features/catalog/customer/customer.css'

export function CartPage() {
  const lines = useCart((state) => state.lines)
  const review = useCartReview(lines)
  const { session } = useAuth()
  const operator = session?.user.roles.includes('Operator')

  return (
    <div className="customer-page customer-subpage">
      <Link className="customer-back" to="/catalog"><ArrowLeft size={16} aria-hidden="true" /> Kataloqa qayıt</Link>
      <PageHeader title="Səbət" description="Məhsulları və sifarişin təxmini məbləğini nəzərdən keçirin." />
      {lines.length === 0 ? (
        <EmptyState title="Səbət boşdur" description="Kataloqdan istədiyiniz məhsulu seçin.">
          <Link className="button primary" to="/catalog"><ShoppingBag size={18} aria-hidden="true" /> Məhsullara bax</Link>
        </EmptyState>
      ) : (
        <div className="customer-split">
          <section className="customer-panel" aria-labelledby="cart-items-heading">
            <div className="customer-panel-heading"><h2 id="cart-items-heading">Məhsullar</h2></div>
            {review.loading && <LoadingState />}
            {review.firstError && <ErrorState error={review.firstError} onRetry={review.refresh} />}
            <ul className="cart-items" aria-label="Səbətdəki məhsullar">
              {review.items.map(({ line, product, unavailable }) => (
                <CartItem key={line.productId} line={line} product={product} unavailable={unavailable} editable />
              ))}
            </ul>
          </section>
          <CartSummary count={review.count} preview={review.preview}>
            {operator ? <p>Sifarişi müştəri hesabı ilə verə bilərsiniz.</p> : review.ready ? (
              <Link className="button primary" to="/checkout">Sifarişə keç <ArrowRight size={17} aria-hidden="true" /></Link>
            ) : <button className="button primary" disabled>Sifarişə keç <ArrowRight size={17} aria-hidden="true" /></button>}
          </CartSummary>
        </div>
      )}
    </div>
  )
}
