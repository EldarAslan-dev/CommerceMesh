import { zodResolver } from '@hookform/resolvers/zod'
import { Save, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { ErrorState } from '@/components/ui/ErrorState'
import { ApiError } from '@/lib/errors'
import { money, numeric } from '@/lib/format'
import { useRetryWindow } from '@/features/gateway/hooks/useRetryWindow'
import { useSaveProduct } from '../hooks/useOperatorCatalog'
import { fromMinorUnits, productForm, toMinorUnits, type ProductForm } from '../schemas/productForm'
import type { OperatorProduct } from '../types/operatorProduct'

interface EditorProps {
  initial?: OperatorProduct
  current?: OperatorProduct
  refresh: () => Promise<unknown>
  close: () => void
  saved: (item: OperatorProduct) => void
}

export function ProductEditor({ initial, current, refresh, close, saved }: EditorProps) {
  const [version, setVersion] = useState(initial?.version)
  const [refreshNeeded, setRefreshNeeded] = useState(false)
  const [createUncertain, setCreateUncertain] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const mutation = useSaveProduct()
  const waiting = useRetryWindow(mutation.error)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus() }, [])
  const { register, handleSubmit, setError, formState: { errors, isSubmitting }, getValues } = useForm<ProductForm>({
    resolver: zodResolver(productForm),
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
      if (error instanceof ApiError && error.serverTitle === 'A product with this SKU already exists.') {
        setError('sku', { message: 'Bu SKU artıq başqa məhsula aiddir.' })
      }
      if (error instanceof ApiError && error.status === 400 && error.fields) {
        const fieldsByKey = { sku: 'sku', name: 'name', description: 'description', priceminor: 'price' } as const
        for (const [key] of Object.entries(error.fields)) {
          const field = fieldsByKey[key.toLowerCase() as keyof typeof fieldsByKey]
          if (field) setError(field, { message: 'Daxil edilən dəyəri yoxlayın.' })
        }
      }
      const ambiguous = !(error instanceof ApiError) || !error.status || error.status >= 500
      if ((error instanceof ApiError && error.serverTitle === 'Product version no longer matches.') || ambiguous) {
        if (initial) setRefreshNeeded(true)
        else setCreateUncertain(true)
        await reload()
      }
    }
  }

  return <section className="panel ops-inspector" aria-labelledby="product-editor-title">
    <div className="ops-section-head">
      <h2 id="product-editor-title" tabIndex={-1} ref={heading}>{initial ? 'Məhsulu redaktə et' : 'Yeni məhsul'}</h2>
      <button type="button" className="ops-icon-button" onClick={close} disabled={isSubmitting} aria-label="Redaktoru bağla"><X size={20} /></button>
    </div>
    {reviewRequired && <div className="ops-notice" aria-live="polite">
      <p>{current && !refreshing
        ? `Cari qeyd: ${current.name} · ${current.sku} · ${money(current.priceMinor)} · ${current.isActive ? 'Aktiv' : 'Passiv'} · versiya ${numeric(current.version)}.`
        : 'Cari qeyd bu səhifədə tapılmadı. Siyahıda məhsulu tapın və yenilənmiş qeydi nəzərdən keçirin.'}</p>
      {current && <details className="ops-current-detail"><summary>Cari təsvir</summary><p>{current.description}</p></details>}
      <button type="button" className="button secondary" disabled={!current || refreshing} onClick={() => {
        if (!current) return
        setVersion(current.version)
        setRefreshNeeded(false)
        mutation.reset()
      }}>Cari versiyanı tətbiq et</button>
    </div>}
    {createUncertain && <div className="ops-notice">
      <p>Sorğunun nəticəsi məlum deyil. Yenilənmiş kataloqda <strong>{getValues('sku')}</strong> SKU-nu yoxlayın.</p>
      <button className="button secondary" type="button" disabled={refreshing} onClick={() => {
        setCreateUncertain(false)
        mutation.reset()
      }}>Kataloqu yoxladım</button>
    </div>}
    <form className="ops-form" onSubmit={handleSubmit(submit)}>
      <label className="input-group ops-field" htmlFor="product-sku">SKU
        <input id="product-sku" className="field" maxLength={200} {...register('sku')} aria-invalid={Boolean(errors.sku)} aria-describedby={errors.sku ? 'product-sku-error' : undefined} />
        {errors.sku && <span className="ops-field-error" id="product-sku-error">{errors.sku.message}</span>}
      </label>
      <label className="input-group ops-field" htmlFor="product-name">Məhsulun adı
        <input id="product-name" className="field" maxLength={200} {...register('name')} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'product-name-error' : undefined} />
        {errors.name && <span className="ops-field-error" id="product-name-error">{errors.name.message}</span>}
      </label>
      <label className="input-group ops-field" htmlFor="product-description">Təsvir
        <textarea id="product-description" className="field" rows={3} maxLength={2000} {...register('description')} aria-invalid={Boolean(errors.description)} aria-describedby={errors.description ? 'product-description-error' : undefined} />
        {errors.description && <span className="ops-field-error" id="product-description-error">{errors.description.message}</span>}
      </label>
      <label className="input-group ops-field" htmlFor="product-price">Qiymət (AZN)
        <input id="product-price" className="field" inputMode="decimal" maxLength={20} {...register('price')} aria-invalid={Boolean(errors.price)} aria-describedby={errors.price ? 'product-price-error' : undefined} />
        {errors.price && <span className="ops-field-error" id="product-price-error">{errors.price.message}</span>}
      </label>
      <label className="ops-checkbox"><input type="checkbox" {...register('isActive')} /> Açıq kataloqda göstər</label>
      {mutation.isError && <ErrorState error={mutation.error} />}
      <button className="button primary" disabled={reviewRequired || createUncertain || waiting || isSubmitting}><Save size={16} />{isSubmitting ? 'Saxlanılır…' : 'Məhsulu saxla'}</button>
    </form>
  </section>
}
