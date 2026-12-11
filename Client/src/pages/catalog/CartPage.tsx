import { ArrowLeft, ArrowRight, ShoppingBag } from 'lucide-react'
import { useTranslation } from 'react-i18next'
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
  const { t } = useTranslation(['storefront', 'common'])
  const lines = useCart((state) => state.lines)
  const review = useCartReview(lines)
  const { session } = useAuth()
  const operator = session?.user.roles.includes('Operator')

  return (
    <div className="customer-page customer-subpage">
      <Link className="customer-back" to="/catalog">
        <ArrowLeft size={16} aria-hidden="true" /> {t('common:actions.backToCatalog')}
      </Link>
      <PageHeader title={t('storefront:cart.title')} description={t('storefront:cart.subtitle')} />
      {lines.length === 0 ? (
        <EmptyState title={t('storefront:cart.emptyTitle')} description={t('storefront:cart.emptyDescription')}>
          <Link className="button primary" to="/catalog">
            <ShoppingBag size={18} aria-hidden="true" /> {t('storefront:cart.browseProducts')}
          </Link>
        </EmptyState>
      ) : (
        <div className="customer-split">
          <section className="customer-panel" aria-labelledby="cart-items-heading">
            <div className="customer-panel-heading">
              <h2 id="cart-items-heading">{t('storefront:cart.itemsHeading')}</h2>
            </div>
            {review.loading && <LoadingState />}
            {review.firstError && <ErrorState error={review.firstError} onRetry={review.refresh} />}
            <ul className="cart-items" aria-label={t('storefront:cart.itemsAria')}>
              {review.items.map(({ line, product, unavailable }) => (
                <CartItem key={line.productId} line={line} product={product} unavailable={unavailable} editable />
              ))}
            </ul>
          </section>
          <CartSummary count={review.count} preview={review.preview}>
            {operator ? (
              <p>{t('storefront:cart.operatorBlocked')}</p>
            ) : review.ready ? (
              <Link className="button primary" to="/checkout" data-testid="proceed-checkout">
                {t('storefront:cart.proceedCheckout')} <ArrowRight size={17} aria-hidden="true" />
              </Link>
            ) : (
              <button className="button primary" type="button" disabled>
                {t('storefront:cart.proceedCheckout')} <ArrowRight size={17} aria-hidden="true" />
              </button>
            )}
          </CartSummary>
        </div>
      )}
    </div>
  )
}
