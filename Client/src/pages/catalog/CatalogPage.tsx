import { Search, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { domAnimation, LazyMotion, MotionConfig } from 'motion/react'
import { Pagination } from '@/components/common/Pagination'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { LoadingState } from '@/components/ui/LoadingState'
import { useProducts } from '@/features/catalog/customer/catalog'
import { ProductCard } from '@/features/catalog/customer/ProductCard'
import { StorefrontHero } from '@/features/catalog/customer/StorefrontHero'
import { numeric } from '@/lib/format'
import '@/features/catalog/customer/customer.css'

export function CatalogPage() {
  const [params, setParams] = useSearchParams()
  const search = (params.get('search') ?? '').replaceAll('\0', '').slice(0, 200)
  const [debounced, setDebounced] = useState(search)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(search.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [search])
  const inputPage = Number(params.get('page') ?? 1)
  const page = Number.isInteger(inputPage) && inputPage >= 1 && inputPage <= 2_147_483_647 ? inputPage : 1
  const catalog = useProducts(debounced, page)
  const updateSearch = (value: string) => setParams(value ? { search: value } : {}, { replace: true })

  return (
    <div className="customer-page">
      <StorefrontHero />
      <section id="products" className="catalog-section" aria-labelledby="catalog-heading" tabIndex={-1}>
        <div className="catalog-heading">
          <div>
            <h2 id="catalog-heading">Məhsul kataloqu</h2>
            {catalog.data && <p>{numeric(catalog.data.totalCount)} məhsul</p>}
          </div>
          <div className="catalog-search">
            <Search size={19} aria-hidden="true" />
            <label className="sr-only" htmlFor="catalog-search">Ad və ya SKU üzrə axtarış</label>
            <input id="catalog-search" type="search" value={search} placeholder="Ad və ya SKU üzrə axtarış" maxLength={200}
              onChange={(event) => updateSearch(event.target.value)} />
            {search && <button type="button" aria-label="Axtarışı təmizlə" onClick={() => updateSearch('')}><X size={17} aria-hidden="true" /></button>}
          </div>
        </div>
        {catalog.isPending ? <LoadingState /> : null}
        {catalog.isError && <ErrorState error={catalog.error} onRetry={() => void catalog.refetch()} />}
        {catalog.isFetching && !catalog.isPending && <p className="customer-refresh" role="status">Kataloq yenilənir…</p>}
        {catalog.data?.items.length === 0 && !catalog.isError && (
          <EmptyState title={debounced ? 'Axtarışa uyğun məhsul yoxdur' : 'Bu səhifədə məhsul yoxdur'}>
            {debounced && <button type="button" className="button secondary" onClick={() => updateSearch('')}>Axtarışı təmizlə</button>}
          </EmptyState>
        )}
        {!!catalog.data?.items.length && (
          <MotionConfig reducedMotion="user"><LazyMotion features={domAnimation} strict><div className="product-grid">
            {catalog.data.items.map((product, index) => <ProductCard key={product.id} product={product} index={index} />)}
          </div></LazyMotion></MotionConfig>
        )}
        {catalog.data && <Pagination page={page} pageSize={catalog.data.pageSize} totalCount={catalog.data.totalCount}
          onPage={(next) => setParams({ ...(search ? { search } : {}), ...(next === 1 ? {} : { page: String(next) }) })} />}
      </section>
    </div>
  )
}
