import { Search, X } from 'lucide-react'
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
  const updateSearch = (value: string) => setParams(value ? { search: value } : {}, { replace: true })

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
          <div className="catalog-search">
            <Search size={19} aria-hidden="true" />
            <label className="sr-only" htmlFor="catalog-search">{t('storefront:catalog.searchLabel')}</label>
            <input
              id="catalog-search"
              type="search"
              value={search}
              placeholder={t('storefront:catalog.searchPlaceholder')}
              maxLength={200}
              onChange={(event) => updateSearch(event.target.value)}
            />
            {search && (
              <button type="button" aria-label={t('common:actions.clearSearch')} onClick={() => updateSearch('')}>
                <X size={17} aria-hidden="true" />
              </button>
            )}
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
        {!!catalog.data?.items.length && (
          <div className="product-grid">
            {catalog.data.items.map((product, index) => <ProductCard key={product.id} product={product} index={index} />)}
          </div>
        )}
        {catalog.data && (
          <Pagination
            page={page}
            pageSize={catalog.data.pageSize}
            totalCount={catalog.data.totalCount}
            onPage={(next) => setParams({ ...(search ? { search } : {}), ...(next === 1 ? {} : { page: String(next) }) })}
          />
        )}
      </section>
    </div>
  )
}
