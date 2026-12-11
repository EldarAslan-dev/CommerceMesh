import { zodResolver } from '@hookform/resolvers/zod'
import { RotateCcw } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { ErrorState } from '@/components/ui/ErrorState'
import { useState } from 'react'
import { ApiError } from '@/lib/errors'
import { useRetryWindow } from '@/features/gateway/hooks/useRetryWindow'
import { useRetrySaga } from '../hooks/useOperatorOrders'
import { retryForm, type RetryForm } from '../schemas/retryForm'
import type { Saga } from '../types/operatorOrders'

export function SagaRetryForm({ saga, refresh, canReview, onAccepted }: {
  saga: Saga
  refresh: () => Promise<unknown>
  canReview: boolean
  onAccepted: () => void
}) {
  const [checkedVersion, setCheckedVersion] = useState(saga.version)
  const [reloadRequired, setReloadRequired] = useState(false)
  const { register, handleSubmit, formState: { errors }, reset } = useForm<RetryForm>({
    resolver: zodResolver(retryForm), defaultValues: { reason: '' },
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

  return <form className="ops-form" onSubmit={handleSubmit(submit)}>
    <label className="input-group ops-field" htmlFor="retry-reason">
      Təkrar icranın səbəbi
      <textarea id="retry-reason" className="field" rows={3} maxLength={500} {...register('reason')}
        aria-invalid={Boolean(errors.reason)} aria-describedby={errors.reason ? 'retry-reason-error' : undefined} />
      {errors.reason && <span className="ops-field-error" id="retry-reason-error">{errors.reason.message}</span>}
    </label>
    {(changed || reloadRequired) && <div className="ops-notice">
      <p>Son mərhələ və versiyanı nəzərdən keçirin. Cari versiya: {saga.version.toString()}.</p>
      <button type="button" className="button secondary" disabled={!canReview} onClick={() => {
        setCheckedVersion(saga.version)
        setReloadRequired(false)
        retry.reset()
      }}>Cari versiyanı tətbiq et</button>
    </div>}
    {retry.isError && <ErrorState error={retry.error} />}
    <button className="button primary" disabled={changed || reloadRequired || !canReview || waiting || retry.isPending || saga.step !== 'Compensating'}>
      <RotateCcw size={16} /> {retry.isPending ? 'Göndərilir…' : 'Təkrar icra et'}
    </button>
  </form>
}
