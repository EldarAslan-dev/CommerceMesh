import { zodResolver } from '@hookform/resolvers/zod'
import { Boxes, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { ErrorState } from '@/components/ui/ErrorState'
import { ApiError } from '@/lib/errors'
import { numeric } from '@/lib/format'
import { useRetryWindow } from '@/features/gateway/hooks/useRetryWindow'
import { CopyId } from '@/features/orders/operator/components/EventDetails'
import { useAdjustStock } from '../hooks/useStock'
import { buildAdjustmentFormSchema, type AdjustmentForm } from '../schemas/adjustmentForm'
import type { Stock } from '../types/stock'
import { ActiveProductPicker, type ProductSelection } from './ActiveProductPicker'

interface StockEditorProps {
  initial?: Stock
  activeStock?: Stock
  currentStockFor: (productId: string) => Stock | undefined
  refresh: () => Promise<unknown>
  close: () => void
  saved: (stock: Stock) => void
}

interface Adjustment extends AdjustmentForm {
  productId: string
  expectedVersion: bigint
}

export function StockEditor({ initial, activeStock, currentStockFor, refresh, close, saved }: StockEditorProps) {
  const { t, i18n } = useTranslation(['operator', 'common'])
  const [selection, setSelection] = useState<ProductSelection>()
  const [expectedVersion, setExpectedVersion] = useState(initial?.version ?? 0n)
  const [reviewNeeded, setReviewNeeded] = useState(false)
  const [confirmation, setConfirmation] = useState<Adjustment>()
  const [missingProduct, setMissingProduct] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const schema = useMemo(() => buildAdjustmentFormSchema(), [i18n.language])
  const { register, handleSubmit, setError, clearErrors, formState: { errors } } = useForm<AdjustmentForm>({
    resolver: zodResolver(schema),
    defaultValues: { delta: '', reason: '' },
  })
  const mutation = useAdjustStock()
  const waiting = useRetryWindow(mutation.error)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus() }, [])
  const productId = initial?.productId ?? selection?.id
  const current = initial ? activeStock : selection && currentStockFor(selection.id)
  const reviewRequired = reviewNeeded || Boolean(current && current.version !== expectedVersion)
  const canRetryInitialization = Boolean(selection && expectedVersion === 0n && !current && refreshing === false)

  function confirm(values: AdjustmentForm) {
    if (!productId) return setMissingProduct(true)
    if (reviewRequired || waiting) return
    if (expectedVersion === 0n && Number(values.delta) <= 0) {
      return setError('delta', { message: t('operator:inventory.validation.positiveInitial') })
    }
    clearErrors()
    setConfirmation({ productId, expectedVersion, ...values })
  }

  async function submit(adjustment: Adjustment) {
    try {
      const updated = await mutation.mutateAsync({ ...adjustment, delta: Number(adjustment.delta) })
      saved(updated)
    } catch (error) {
      setConfirmation(undefined)
      if (!(error instanceof ApiError) || !error.status || error.status === 409 || error.status >= 500) {
        setReviewNeeded(true)
        setRefreshing(true)
        try { await refresh() } finally { setRefreshing(false) }
      }
    }
  }

  return (
    <section className="panel ops-inspector" aria-labelledby="stock-editor-title">
      <div className="ops-section-head">
        <h2 id="stock-editor-title" tabIndex={-1} ref={heading}>
          {initial ? t('operator:inventory.editorAdjustTitle') : t('operator:inventory.editorInitTitle')}
        </h2>
        <button
          type="button"
          className="ops-icon-button"
          onClick={close}
          disabled={mutation.isPending}
          aria-label={t('operator:inventory.closeEditorAria')}
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      {initial ? (
        <CopyId value={initial.productId} label={t('operator:inventory.copyProductIdAria')} />
      ) : (
        <ActiveProductPicker
          selected={selection}
          onSelect={(product) => {
            if (selection?.id === product.id) return
            setSelection(product)
            setExpectedVersion(0n)
            setReviewNeeded(false)
            setMissingProduct(false)
            mutation.reset()
          }}
        />
      )}
      {missingProduct && <p className="ops-field-error" role="alert">{t('operator:inventory.missingProduct')}</p>}
      {selection && (
        <p className="ops-muted">
          {t('operator:inventory.selectedProduct')} <strong>{selection.name}</strong>
        </p>
      )}
      {reviewRequired && (
        <div className="ops-notice">
          <p>
            {current && !refreshing
              ? t('operator:inventory.conflictSummary', {
                available: numeric(current.availableQty),
                reserved: numeric(current.reservedQty),
                version: numeric(current.version),
              })
              : t('operator:inventory.conflictMissing')}
          </p>
          <button
            type="button"
            className="button secondary"
            data-testid="stock-apply-version"
            disabled={(!current && !canRetryInitialization) || refreshing}
            onClick={() => {
              setExpectedVersion(current?.version ?? 0n)
              setReviewNeeded(false)
              mutation.reset()
            }}
          >
            {current
              ? t('operator:sagaDetail.applyCurrentVersion')
              : canRetryInitialization
                ? t('operator:inventory.continueInitialVersion')
                : t('operator:sagaDetail.applyCurrentVersion')}
          </button>
        </div>
      )}
      <form className="ops-form" onSubmit={handleSubmit(confirm)}>
        <label className="input-group ops-field" htmlFor="stock-delta">
          {t('operator:inventory.fieldDelta')}
          <input
            id="stock-delta"
            className="field"
            inputMode="text"
            maxLength={11}
            placeholder={t('operator:inventory.fieldDeltaPlaceholder')}
            {...register('delta')}
            aria-invalid={Boolean(errors.delta)}
            aria-describedby={errors.delta ? 'stock-delta-error' : undefined}
          />
          {errors.delta && <span id="stock-delta-error" className="ops-field-error">{errors.delta.message}</span>}
        </label>
        <label className="input-group ops-field" htmlFor="stock-reason">
          {t('operator:inventory.fieldReason')}
          <textarea
            id="stock-reason"
            className="field"
            rows={3}
            maxLength={500}
            {...register('reason')}
            aria-invalid={Boolean(errors.reason)}
            aria-describedby={errors.reason ? 'stock-reason-error' : undefined}
          />
          {errors.reason && <span id="stock-reason-error" className="ops-field-error">{errors.reason.message}</span>}
        </label>
        {mutation.isError && <ErrorState error={mutation.error} />}
        <button className="button primary" data-testid="stock-review-submit" disabled={reviewRequired || waiting || mutation.isPending}>
          <Boxes size={16} aria-hidden="true" /> {t('operator:inventory.reviewAdjustment')}
        </button>
      </form>
      {confirmation && (
        <ConfirmDialog
          title={t('operator:inventory.confirmTitle')}
          confirmLabel={mutation.isPending ? t('common:actions.submitting') : t('operator:inventory.confirmSubmit')}
          pending={mutation.isPending}
          confirmDisabled={reviewRequired}
          onConfirm={() => void submit(confirmation)}
          onClose={() => {
            if (!mutation.isPending) setConfirmation(undefined)
          }}
        >
          <dl className="ops-key-values ops-confirmation">
            <div><dt>{t('operator:inventory.confirmProduct')}</dt><dd>{selection?.name ?? confirmation.productId}</dd></div>
            <div><dt>{t('operator:inventory.confirmDelta')}</dt><dd>{Number(confirmation.delta) > 0 ? '+' : ''}{numeric(Number(confirmation.delta))}</dd></div>
            <div><dt>{t('operator:inventory.confirmReason')}</dt><dd>{confirmation.reason}</dd></div>
            <div><dt>{t('operator:inventory.confirmExpectedVersion')}</dt><dd>{numeric(confirmation.expectedVersion)}</dd></div>
          </dl>
        </ConfirmDialog>
      )}
    </section>
  )
}
