import { ArrowLeft, ArrowRight, CircleAlert } from 'lucide-react'
import { Controller, useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { LoadingState } from '@/components/ui/LoadingState'
import { CartItem } from '@/features/catalog/customer/CartItem'
import { CartSummary } from '@/features/catalog/customer/CartSummary'
import { useCartReview } from '@/features/catalog/customer/useCartReview'
import { useCheckoutSubmission } from '@/features/orders/customer/useCheckoutSubmission'
import { PaymentScenarioPicker, type PaymentScenario } from '@/features/paymentsandbox/customer/PaymentScenario'
import { useCart } from '@/stores/cart'
import '@/features/catalog/customer/customer.css'

export function CheckoutPage() {
  const cartLines = useCart((state) => state.lines)
  const { attempt, submit, pending, issue, coolingDown } = useCheckoutSubmission()
  const review = useCartReview(attempt?.body.lines ?? cartLines)
  const { control, handleSubmit } = useForm<{ sandboxPaymentScenario: PaymentScenario }>({
    defaultValues: { sandboxPaymentScenario: attempt?.body.sandboxPaymentScenario },
  })

  return (
    <div className="customer-page customer-subpage checkout-page">
      <Link className="customer-back" to="/cart"><ArrowLeft size={16} aria-hidden="true" /> Səbətə qayıt</Link>
      <PageHeader title="Sifarişi tamamla" description="Məhsulları yoxlayın və sınaq ödənişinin nəticəsini seçin." />
      {cartLines.length === 0 && !attempt ? (
        <EmptyState title="Sifariş üçün məhsul seçin"><Link className="button primary" to="/catalog">Kataloqa keç</Link></EmptyState>
      ) : (
        <form className="customer-split" noValidate onSubmit={(event) => {
          if (attempt) {
            event.preventDefault()
            void submit(attempt.body)
          } else if (review.ready) {
            void handleSubmit(({ sandboxPaymentScenario }) => submit({ lines: cartLines, sandboxPaymentScenario }))(event)
          } else {
            event.preventDefault()
          }
        }}>
          <div className="customer-stack">
            {issue != null && <ErrorState error={issue} />}
            {attempt && !pending && (
              <div className="checkout-notice" role="status">
                <CircleAlert size={20} aria-hidden="true" />
                <div><strong>Sifarişin qəbul edilib-edilmədiyi bilinmir.</strong><p>Eyni sifarişi təhlükəsiz təkrar göndərin və ya <Link to="/orders">sifariş tarixçəsinə</Link> baxın.</p></div>
              </div>
            )}
            <section className="customer-panel" aria-labelledby="checkout-lines">
              <div className="customer-panel-heading"><h2 id="checkout-lines">Sifarişdəki məhsullar</h2></div>
              {review.loading && <LoadingState />}
              {review.firstError && <ErrorState error={review.firstError} onRetry={review.refresh} />}
              {!attempt && review.items.some((item) => item.unavailable) && (
                <p className="checkout-notice">Davam etmək üçün mövcud olmayan məhsulları <Link to="/cart">səbətdən</Link> çıxarın.</p>
              )}
              <ul className="cart-items">
                {review.items.map(({ line, product, unavailable }) => (
                  <CartItem key={line.productId} line={line} product={product} unavailable={unavailable} editable={false} />
                ))}
              </ul>
            </section>
            <section className="customer-panel checkout-payment">
              <Controller control={control} name="sandboxPaymentScenario" rules={{ required: 'Ödəniş ssenarisi seçin.' }}
                render={({ field, fieldState }) => (
                  <PaymentScenarioPicker value={attempt?.body.sandboxPaymentScenario ?? field.value}
                    disabled={pending || Boolean(attempt)} error={fieldState.error?.message} inputRef={field.ref} onChange={field.onChange} />
                )} />
            </section>
            {!attempt && <p className="checkout-history-link">Əvvəl göndərmisiniz? <Link to="/orders">Sifariş tarixçəsini yoxlayın.</Link></p>}
          </div>
          <CartSummary count={review.count} preview={review.preview}>
            <button className="button primary" type="submit" disabled={pending || coolingDown || (!attempt && !review.ready)}>
              {pending ? 'Göndərilir…' : attempt ? 'Eyni sifarişi göndər' : 'Sifarişi göndər'} <ArrowRight size={17} aria-hidden="true" />
            </button>
          </CartSummary>
        </form>
      )}
    </div>
  )
}
