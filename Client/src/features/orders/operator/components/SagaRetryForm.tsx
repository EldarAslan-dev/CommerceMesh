import { zodResolver } from '@hookform/resolvers/zod'
import { RotateCcw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { ErrorState } from '@/components/ui/ErrorState'
import { ApiError } from '@/lib/errors'
import { useRetryWindow } from '@/features/gateway/hooks/useRetryWindow'
import { useRetrySaga } from '../hooks/useOperatorOrders'
import { buildRetryFormSchema, type RetryForm } from '../schemas/retryForm'
import type { Saga } from '../types/operatorOrders'

export function SagaRetryForm({ saga, refresh, canReview, onAccepted }: {
  saga: Saga
  refresh: () => Promise<unknown>
  canReview: boolean
  onAccepted: () => void
}) {
  const { t, i18n } = useTranslation(['operator', 'common'])
  const [checkedVersion, setCheckedVersion] = useState(saga.version)
  const [reloadRequired, setReloadRequired] = useState(false)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const schema = useMemo(() => buildRetryFormSchema(), [i18n.language])
  const { register, handleSubmit, formState: { errors }, reset } = useForm<RetryForm>({
    resolver: zodResolver(schema),
    defaultValues: { reason: '' },
  })
  const retry = useRetrySaga(saga.orderId)
  const waiting = useRetryWindow(retry.error)
  const changed = checkedVersion !== saga.version

  async function submit(values: RetryForm) {
    if (changed || reloadRequired || !canReview || waiting) return
    try {
      const result = await retry.mutateAsync({ reason: values.reason, expectedVersion: checkedVersion })
      setCheckedVersion(result.version)
      reset()
      onAccepted()
    } catch (error) {
      if (!(error instanceof ApiError) || !error.status || error.status === 409 || error.status >= 500) {
        setReloadRequired(true)
        await refresh()
      }
    }
  }

  return (
    <form className="ops-form" onSubmit={handleSubmit(submit)}>
      <label className="input-group ops-field" htmlFor="retry-reason">
        {t('operator:sagaDetail.retryReasonLabel')}
        <textarea
          id="retry-reason"
          className="field"
          rows={3}
          maxLength={500}
          placeholder={t('operator:sagaDetail.retryReasonPlaceholder')}
          {...register('reason')}
          aria-invalid={Boolean(errors.reason)}
          aria-describedby={errors.reason ? 'retry-reason-error' : undefined}
        />
        {errors.reason && <span className="ops-field-error" id="retry-reason-error">{errors.reason.message}</span>}
      </label>
      {(changed || reloadRequired) && (
        <div className="ops-notice">
          <p>{t('operator:sagaDetail.retryVersionChanged', { version: saga.version.toString() })}</p>
          <button
            type="button"
            className="button secondary"
            disabled={!canReview}
            onClick={() => {
              setCheckedVersion(saga.version)
              setReloadRequired(false)
              retry.reset()
            }}
          >
            {t('operator:sagaDetail.applyCurrentVersion')}
          </button>
        </div>
      )}
      {retry.isError && <ErrorState error={retry.error} />}
      <button
        className="button primary"
        data-testid="saga-retry-submit"
        disabled={changed || reloadRequired || !canReview || waiting || retry.isPending || saga.step !== 'Compensating'}
      >
        <RotateCcw size={16} aria-hidden="true" />{' '}
        {retry.isPending ? t('common:actions.submitting') : t('operator:sagaDetail.retrySubmit')}
      </button>
    </form>
  )
}
