import { useState } from 'react'
import { Check } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Pagination } from '@/components/common/Pagination'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { LoadingState } from '@/components/ui/LoadingState'
import { useActiveProductOptions } from '@/features/catalog/operator/hooks/useOperatorCatalog'
import { CatalogSearch } from '@/pages/ops/OpsPageTools'

export interface ProductSelection { id: string; name: string; sku: string }

export function ActiveProductPicker({ selected, onSelect }: { selected?: ProductSelection; onSelect: (product: ProductSelection) => void }) {
  const { t } = useTranslation('operator')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const query = useActiveProductOptions(page, search, true)

  return (
    <div className="ops-picker">
      <CatalogSearch
        id="stock-picker-search"
        search={search}
        onSearch={(value) => {
          setSearch(value)
          setPage(1)
        }}
      />
      {query.isPending && <LoadingState />}
      {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
      {query.data && (
        <>
          {query.data.items.length ? (
            <ul className="ops-picker-list" aria-label={t('inventory.pickerListAria')}>
              {query.data.items.map((product) => (
                <li key={product.id}>
                  <button
                    type="button"
                    className="ops-picker-item"
                    aria-pressed={selected?.id === product.id}
                    onClick={() => onSelect(product)}
                  >
                    <span>{product.name} <code>{product.sku}</code></span>
                    {selected?.id === product.id && <Check size={16} aria-hidden="true" />}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title={t('inventory.pickerEmpty')} />
          )}
          <Pagination page={query.data.page} pageSize={query.data.pageSize} totalCount={query.data.totalCount} onPage={setPage} />
        </>
      )}
    </div>
  )
}
