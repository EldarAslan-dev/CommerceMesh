import { zodResolver } from '@hookform/resolvers/zod'
import { Save, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { ErrorState } from '@/components/ui/ErrorState'
import { ApiError } from '@/lib/errors'
import { money, numeric } from '@/lib/format'
import { useRetryWindow } from '@/features/gateway/hooks/useRetryWindow'
import { useSaveProduct } from '../hooks/useOperatorCatalog'
import { buildProductFormSchema, fromMinorUnits, toMinorUnits, type ProductForm } from '../schemas/productForm'
import type { OperatorProduct } from '../types/operatorProduct'

interface EditorProps {
  initial?: OperatorProduct
  current?: OperatorProduct
  refresh: () => Promise<unknown>
  close: () => void
  saved: (item: OperatorProduct) => void
}

export function ProductEditor({ initial, current, refresh, close, saved }: EditorProps) {
  const { t, i18n } = useTranslation('operator')
  const [version, setVersion] = useState(initial?.version)
  const [refreshNeeded, setRefreshNeeded] = useState(false)
  const [createUncertain, setCreateUncertain] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const mutation = useSaveProduct()
  const waiting = useRetryWindow(mutation.error)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus() }, [])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const schema = useMemo(() => buildProductFormSchema(), [i18n.language])
  const { register, handleSubmit, setError, formState: { errors, isSubmitting }, getValues } = useForm<ProductForm>({
    resolver: zodResolver(schema),
    defaultValues: initial
      ? { sku: initial.sku, name: initial.name, description: initial.description, price: fromMinorUnits(initial.priceMinor), isActive: initial.isActive }
      : { sku: '', name: '', description: '', price: '', isActive: true },
  })
  const reviewRequired = Boolean(initial) && (refreshNeeded || Boolean(current && current.version !== version))

  async function reload() {
    setRefreshing(true)
    try { await refresh() } finally { setRefreshing(false) }
  }

  async function submit({ price, ...fields }: ProductForm) {
    if (reviewRequired || createUncertain || waiting || (initial && !version)) return
    try {
      const updated = await mutation.mutateAsync({
        values: { ...fields, priceMinor: toMinorUnits(price) },
        editing: initial && version ? { id: initial.id, version } : undefined,
      })
      saved(updated)
    } catch (error) {
      if (error instanceof ApiError && error.status === 400 && error.fields) {
        const fieldsByKey = { sku: 'sku', name: 'name', description: 'description', priceminor: 'price' } as const
        for (const [key] of Object.entries(error.fields)) {
          const field = fieldsByKey[key.toLowerCase() as keyof typeof fieldsByKey]
          if (field) setError(field, { message: t('catalog.validation.checkValue') })
        }
      }
      // Map conflicts strictly by HTTP status/code (never parse backend English title strings)
      if (error instanceof ApiError && error.status === 409) {
        if (initial) {
          setRefreshNeeded(true)
          await reload()
        } else {
          setError('sku', { message: t('catalog.validation.conflictRetry') })
        }
        return
      }
      const ambiguous = !(error instanceof ApiError) || !error.status || error.status >= 500
      if (ambiguous) {
        if (initial) setRefreshNeeded(true)
        else setCreateUncertain(true)
        await reload()
      }
    }
  }

  return (
    <section className="panel ops-inspector" aria-labelledby="product-editor-title">
      <div className="ops-section-head">
        <h2 id="product-editor-title" tabIndex={-1} ref={heading}>
          {initial ? t('catalog.editorEditTitle') : t('catalog.editorCreateTitle')}
        </h2>
        <button
          type="button"
          className="ops-icon-button"
          onClick={close}
          disabled={isSubmitting}
          aria-label={t('catalog.closeEditorAria')}
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      {reviewRequired && (
        <div className="ops-notice" aria-live="polite">
          <p>
            {current && !refreshing
              ? t('catalog.conflictSummary', {
                name: current.name,
                sku: current.sku,
                price: money(current.priceMinor),
                status: current.isActive ? t('catalog.active') : t('catalog.inactive'),
                version: numeric(current.version),
              })
              : t('catalog.conflictMissing')}
          </p>
          {current && (
            <details className="ops-current-detail">
              <summary>{t('catalog.currentDescription')}</summary>
              <p>{current.description}</p>
            </details>
          )}
          <button
            type="button"
            className="button secondary"
            data-testid="product-apply-version"
            disabled={!current || refreshing}
            onClick={() => {
              if (!current) return
              setVersion(current.version)
              setRefreshNeeded(false)
              mutation.reset()
            }}
          >
            {t('sagaDetail.applyCurrentVersion')}
          </button>
        </div>
      )}
      {createUncertain && (
        <div className="ops-notice">
          <p>{t('catalog.createUncertain', { sku: getValues('sku') })}</p>
          <button
            className="button secondary"
            type="button"
            disabled={refreshing}
            onClick={() => {
              setCreateUncertain(false)
              mutation.reset()
            }}
          >
            {t('catalog.catalogChecked')}
          </button>
        </div>
      )}
      <form className="ops-form" onSubmit={handleSubmit(submit)}>
        <label className="input-group ops-field" htmlFor="product-sku">
          {t('catalog.fieldSku')}
          <input id="product-sku" className="field" maxLength={200} {...register('sku')} aria-invalid={Boolean(errors.sku)} aria-describedby={errors.sku ? 'product-sku-error' : undefined} />
          {errors.sku && <span className="ops-field-error" id="product-sku-error">{errors.sku.message}</span>}
        </label>
        <label className="input-group ops-field" htmlFor="product-name">
          {t('catalog.fieldName')}
          <input id="product-name" className="field" maxLength={200} {...register('name')} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'product-name-error' : undefined} />
          {errors.name && <span className="ops-field-error" id="product-name-error">{errors.name.message}</span>}
        </label>
        <label className="input-group ops-field" htmlFor="product-description">
          {t('catalog.fieldDescription')}
          <textarea id="product-description" className="field" rows={3} maxLength={2000} {...register('description')} aria-invalid={Boolean(errors.description)} aria-describedby={errors.description ? 'product-description-error' : undefined} />
          {errors.description && <span className="ops-field-error" id="product-description-error">{errors.description.message}</span>}
        </label>
        <label className="input-group ops-field" htmlFor="product-price">
          {t('catalog.fieldPrice')}
          <input id="product-price" className="field" inputMode="decimal" maxLength={20} {...register('price')} aria-invalid={Boolean(errors.price)} aria-describedby={errors.price ? 'product-price-error' : undefined} />
          {errors.price && <span className="ops-field-error" id="product-price-error">{errors.price.message}</span>}
        </label>
        <label className="ops-checkbox">
          <input type="checkbox" id="product-active" {...register('isActive')} /> {t('catalog.fieldActive')}
        </label>
        {mutation.isError && <ErrorState error={mutation.error} />}
        <button className="button primary" data-testid="product-save" disabled={reviewRequired || createUncertain || waiting || isSubmitting}>
          <Save size={16} aria-hidden="true" />
          {isSubmitting ? t('catalog.saving') : t('catalog.saveProduct')}
        </button>
      </form>
    </section>
  )
}
