import { ArrowLeft, ArrowRight, CircleAlert, ShieldCheck } from 'lucide-react'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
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
  const { t } = useTranslation(['storefront', 'common'])
  const cartLines = useCart((state) => state.lines)
  const { attempt, submit, pending, issue, coolingDown } = useCheckoutSubmission()
  const review = useCartReview(attempt?.body.lines ?? cartLines)
  const { control, handleSubmit } = useForm<{ sandboxPaymentScenario: PaymentScenario }>({
    defaultValues: { sandboxPaymentScenario: attempt?.body.sandboxPaymentScenario },
  })

  return (
    <div className="customer-page customer-subpage checkout-page">
      <Link className="customer-back" to="/cart">
        <ArrowLeft size={16} aria-hidden="true" /> {t('storefront:checkout.backToCart')}
      </Link>
      <PageHeader title={t('storefront:checkout.title')} description={t('storefront:checkout.subtitle')}>
        <span className="idempotency-pill">
          <ShieldCheck size={15} aria-hidden="true" /> {t('storefront:checkout.idempotencyBadge')}
        </span>
      </PageHeader>

      <ol className="checkout-steps">
        <li data-active="true">{t('storefront:checkout.stepReview')}</li>
        <li data-active="true" aria-current="step">{t('storefront:checkout.stepPayment')}</li>
        <li data-active="false">{t('storefront:checkout.stepTrack')}</li>
      </ol>

      {cartLines.length === 0 && !attempt ? (
        <EmptyState title={t('storefront:checkout.emptyTitle')}>
          <Link className="button primary" to="/catalog">{t('storefront:checkout.goCatalog')}</Link>
        </EmptyState>
      ) : (
        <form
          className="customer-split"
          noValidate
          onSubmit={(event) => {
            if (attempt) {
              event.preventDefault()
              void submit(attempt.body)
            } else if (review.ready) {
              void handleSubmit(({ sandboxPaymentScenario }) => submit({ lines: cartLines, sandboxPaymentScenario }))(event)
            } else {
              event.preventDefault()
            }
          }}
        >
          <div className="customer-stack">
            {issue != null && <ErrorState error={issue} />}
            {attempt && !pending && (
              <div className="checkout-notice" role="status" data-testid="ambiguous-checkout-notice">
                <CircleAlert size={20} aria-hidden="true" />
                <div>
                  <strong>{t('storefront:checkout.ambiguousTitle')}</strong>
                  <p>
                    {t('storefront:checkout.ambiguousBodyBefore')}
                    <Link to="/orders">{t('storefront:checkout.ambiguousBodyLink')}</Link>
                    {t('storefront:checkout.ambiguousBodyAfter')}
                  </p>
                </div>
              </div>
            )}
            <section className="customer-panel" aria-labelledby="checkout-lines">
              <div className="customer-panel-heading">
                <h2 id="checkout-lines">{t('storefront:checkout.linesHeading')}</h2>
              </div>
              {review.loading && <LoadingState />}
              {review.firstError && <ErrorState error={review.firstError} onRetry={review.refresh} />}
              {!attempt && review.items.some((item) => item.unavailable) && (
                <p className="checkout-notice">
                  {t('storefront:checkout.removeUnavailableBefore')}
                  <Link to="/cart">{t('storefront:checkout.removeUnavailableLink')}</Link>
                  {t('storefront:checkout.removeUnavailableAfter')}
                </p>
              )}
              <ul className="cart-items">
                {review.items.map(({ line, product, unavailable }) => (
                  <CartItem key={line.productId} line={line} product={product} unavailable={unavailable} editable={false} />
                ))}
              </ul>
            </section>
            <section className="customer-panel checkout-payment">
              <Controller
                control={control}
                name="sandboxPaymentScenario"
                rules={{ required: t('storefront:checkout.scenarioRequired') }}
                render={({ field, fieldState }) => (
                  <PaymentScenarioPicker
                    value={attempt?.body.sandboxPaymentScenario ?? field.value}
                    disabled={pending || Boolean(attempt)}
                    error={fieldState.error?.message}
                    inputRef={field.ref}
                    onChange={field.onChange}
                  />
                )}
              />
            </section>
            {!attempt && (
              <p className="checkout-history-link">
                {t('storefront:checkout.historyPrompt')}{' '}
                <Link to="/orders">{t('storefront:checkout.historyLink')}</Link>
              </p>
            )}
          </div>
          <CartSummary count={review.count} preview={review.preview}>
            <button
              className="button primary"
              type="submit"
              data-testid="checkout-submit"
              disabled={pending || coolingDown || (!attempt && !review.ready)}
            >
              {pending
                ? t('common:actions.submitting')
                : attempt
                  ? t('storefront:checkout.resendOrder')
                  : t('storefront:checkout.submitOrder')}{' '}
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </CartSummary>
        </form>
      )}
    </div>
  )
}
