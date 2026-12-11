import { ArrowDownUp, Search, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { Pagination } from '@/components/common/Pagination'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { useProducts } from '@/features/catalog/customer/catalog'
import { ProductCard } from '@/features/catalog/customer/ProductCard'
import { numeric } from '@/lib/format'
import '@/features/catalog/customer/customer.css'

export function CatalogPage() {
  const { t } = useTranslation(['storefront', 'common'])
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
  const sort = params.get('sort') === 'price-asc' ? 'price-asc' : params.get('sort') === 'price-desc' ? 'price-desc' : ''
  const updateSearch = (value: string) => setParams({
    ...(value ? { search: value } : {}), ...(sort ? { sort } : {}),
  }, { replace: true })
  const products = catalog.data?.items
  const visibleProducts = sort && products
    ? products.toSorted((left, right) => {
      if (left.priceMinor === right.priceMinor) return 0
      const comparison = left.priceMinor < right.priceMinor ? -1 : 1
      return sort === 'price-asc' ? comparison : -comparison
    })
    : products

  return (
    <div className="customer-page">
      <section className="catalog-banner" aria-labelledby="catalog-heading">
        <div>
          <p className="eyebrow">{t('storefront:catalog.kicker')}</p>
          <h1 id="catalog-heading">{t('storefront:catalog.title')}</h1>
          <p>{t('storefront:catalog.subtitle')}</p>
        </div>
        <div className="catalog-search-wrap">
          {catalog.data && (
            <span className="catalog-count-pill">
              {t('storefront:catalog.count', { count: numeric(catalog.data.totalCount) })}
            </span>
          )}
          <div className="catalog-search-row">
            <div className="catalog-search" role="search">
              <Search size={19} aria-hidden="true" />
              <label className="sr-only" htmlFor="catalog-search">{t('storefront:catalog.searchLabel')}</label>
              <input
                id="catalog-search"
                type="search"
                value={search}
                placeholder={t('storefront:catalog.searchPlaceholder')}
                maxLength={200}
                enterKeyHint="search"
                onChange={(event) => updateSearch(event.target.value)}
              />
              {search && (
                <button type="button" aria-label={t('common:actions.clearSearch')} onClick={() => updateSearch('')}>
                  <X size={17} aria-hidden="true" />
                </button>
              )}
            </div>
            <label className="catalog-sort">
              <ArrowDownUp size={18} aria-hidden="true" />
              <span className="sr-only">{t('storefront:catalog.sortPage')}</span>
              <select value={sort} onChange={event => {
                const next = new URLSearchParams(params)
                if (event.target.value) next.set('sort', event.target.value)
                else next.delete('sort')
                setParams(next, { replace: true })
              }}>
                <option value="">{t('storefront:catalog.sortDefault')}</option>
                <option value="price-asc">{t('storefront:catalog.sortPriceLow')}</option>
                <option value="price-desc">{t('storefront:catalog.sortPriceHigh')}</option>
              </select>
            </label>
          </div>
        </div>
      </section>

      <section id="products" className="catalog-section" aria-labelledby="catalog-grid-heading" tabIndex={-1}>
        <h2 id="catalog-grid-heading" className="sr-only">{t('storefront:catalog.title')}</h2>
        {catalog.isPending && (
          <div className="product-grid" role="status" aria-label={t('common:states.loading')}>
            {Array.from({ length: 8 }, (_, index) => <div key={index} className="product-card-skeleton" aria-hidden="true" />)}
          </div>
        )}
        {catalog.isError && <ErrorState error={catalog.error} onRetry={() => void catalog.refetch()} />}
        {catalog.isFetching && !catalog.isPending && (
          <p className="customer-refresh" role="status">{t('storefront:catalog.refreshing')}</p>
        )}
        {catalog.data?.items.length === 0 && !catalog.isError && (
          <EmptyState title={debounced ? t('storefront:catalog.emptySearch') : t('storefront:catalog.emptyPage')}>
            {debounced && (
              <button type="button" className="button secondary" onClick={() => updateSearch('')}>
                {t('common:actions.clearSearch')}
              </button>
            )}
          </EmptyState>
        )}
        {!!visibleProducts?.length && (
          <div className="product-grid">
            {visibleProducts.map((product, index) => <ProductCard key={product.id} product={product} index={index} />)}
          </div>
        )}
        {catalog.data && (
          <Pagination
            page={page}
            pageSize={catalog.data.pageSize}
            totalCount={catalog.data.totalCount}
            onPage={(next) => setParams({
              ...(search ? { search } : {}), ...(sort ? { sort } : {}),
              ...(next === 1 ? {} : { page: String(next) }),
            })}
          />
        )}
      </section>
    </div>
  )
}
