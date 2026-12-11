import { Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PageHeader } from '@/components/common/PageHeader'
import { Pagination } from '@/components/common/Pagination'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { LoadingState } from '@/components/ui/LoadingState'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { ProductEditor } from '@/features/catalog/operator/components/ProductEditor'
import { useOperatorCatalog } from '@/features/catalog/operator/hooks/useOperatorCatalog'
import type { OperatorProduct } from '@/features/catalog/operator/types/operatorProduct'
import { dateTime, money, numeric } from '@/lib/format'
import { CatalogSearch, RefreshButton, useOpsPage } from './OpsPageTools'
import './ops.css'

type Editor = { mode: 'create' } | { mode: 'edit'; product: OperatorProduct }

export default function CatalogPage() {
  const { t } = useTranslation('operator')
  const { page, params, setPage, setFilter } = useOpsPage('page', 2147483647)
  const search = params.get('search')?.replaceAll('\u0000', '').slice(0, 200) ?? ''
  const query = useOperatorCatalog(page, search)
  const [editor, setEditor] = useState<Editor>()
  const [notice, setNotice] = useState('')
  const initial = editor?.mode === 'edit' ? editor.product : undefined
  const current = initial && !query.isError ? query.data?.items.find((item) => item.id === initial.id) : undefined
  const items = query.data?.items ?? []
  const activeCount = items.filter((item) => item.isActive).length
  const inactiveCount = items.length - activeCount

  return (
    <div className="ops-view">
      <PageHeader title={t('catalog.title')} description={t('catalog.subtitle')}>
        <button
          className="button primary"
          type="button"
          data-testid="ops-new-product"
          onClick={() => { setEditor({ mode: 'create' }); setNotice('') }}
        >
          <Plus size={18} aria-hidden="true" /> {t('catalog.newProduct')}
        </button>
      </PageHeader>
      {notice && <p className="ops-success" role="status">{notice}</p>}
      {query.data && (
        <section className="ops-metrics" aria-label={t('catalog.listHeading')}>
          <div className="ops-metric-card" data-tone="accent">
            <span className="ops-metric-label">{t('catalog.metricTotal')}</span>
            <strong className="ops-metric-value">{numeric(query.data.totalCount)}</strong>
          </div>
          <div className="ops-metric-card" data-tone="success">
            <span className="ops-metric-label">{t('catalog.metricActivePage')}</span>
            <strong className="ops-metric-value">{numeric(activeCount)}</strong>
          </div>
          <div className="ops-metric-card">
            <span className="ops-metric-label">{t('catalog.metricInactivePage')}</span>
            <strong className="ops-metric-value">{numeric(inactiveCount)}</strong>
          </div>
        </section>
      )}
      <div className={editor ? 'ops-split ops-edit-split' : undefined}>
        <section className="panel ops-data-panel" aria-labelledby="catalog-ops-title">
          <div className="ops-section-head">
            <div>
              <h2 id="catalog-ops-title">{t('catalog.listHeading')}</h2>
              <p className="ops-muted">{t('catalog.listSubtitle')}</p>
            </div>
            <RefreshButton refreshing={query.isFetching} error={query.error} onRefresh={() => void query.refetch()} />
          </div>
          <div className="toolbar ops-toolbar">
            <CatalogSearch id="operator-catalog-search" search={search} onSearch={(value) => setFilter('search', value, true)} />
          </div>
          {query.isPending && <LoadingState />}
          {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
          {query.data && (
            <>
              {!query.data.items.length ? (
                <EmptyState title={t('catalog.emptyTitle')} description={t('catalog.emptyDescription')} />
              ) : (
                <>
                  <div className="table-wrap ops-desktop-table" role="region" tabIndex={0} aria-label={t('catalog.tableAria')}>
                    <table className="data-table ops-table">
                      <thead>
                        <tr>
                          <th scope="col">{t('catalog.colProduct')}</th>
                          <th scope="col">{t('catalog.colPrice')}</th>
                          <th scope="col">{t('catalog.colVisibility')}</th>
                          <th scope="col">{t('catalog.colUpdated')}</th>
                          <th scope="col"><span className="sr-only">{t('catalog.colEdit')}</span></th>
                        </tr>
                      </thead>
                      <tbody>
                        {query.data.items.map((item) => (
                          <tr key={item.id} data-sku={item.sku}>
                            <th scope="row"><span className="ops-row-name">{item.name}<code>{item.sku}</code></span></th>
                            <td>{money(item.priceMinor, item.currency)}</td>
                            <td>
                              <StatusBadge
                                label={item.isActive ? t('catalog.active') : t('catalog.inactive')}
                                tone={item.isActive ? 'success' : 'neutral'}
                              />
                            </td>
                            <td><time dateTime={item.updatedAt ?? item.createdAt}>{dateTime(item.updatedAt ?? item.createdAt)}</time></td>
                            <td>
                              <button
                                type="button"
                                className="ops-icon-button"
                                data-testid={`edit-product-${item.sku}`}
                                aria-label={t('catalog.editAria', { name: item.name })}
                                aria-pressed={initial?.id === item.id}
                                onClick={() => { setEditor({ mode: 'edit', product: item }); setNotice('') }}
                              >
                                <Pencil size={17} aria-hidden="true" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <ul className="ops-mobile-cards" aria-label={t('catalog.listHeading')}>
                    {query.data.items.map((item) => (
                      <li key={item.id} className="ops-mobile-card">
                        <div className="ops-mobile-card-head">
                          <span className="ops-row-name"><strong>{item.name}</strong><code>{item.sku}</code></span>
                          <button
                            type="button"
                            className="ops-icon-button"
                            aria-label={t('catalog.editAria', { name: item.name })}
                            aria-pressed={initial?.id === item.id}
                            onClick={() => { setEditor({ mode: 'edit', product: item }); setNotice('') }}
                          >
                            <Pencil size={17} aria-hidden="true" />
                          </button>
                        </div>
                        <div className="ops-mobile-card-meta">
                          <div><span>{t('catalog.colPrice')}</span><strong>{money(item.priceMinor, item.currency)}</strong></div>
                          <div>
                            <span>{t('catalog.colVisibility')}</span>
                            <StatusBadge
                              label={item.isActive ? t('catalog.active') : t('catalog.inactive')}
                              tone={item.isActive ? 'success' : 'neutral'}
                            />
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <Pagination page={query.data.page} pageSize={query.data.pageSize} totalCount={query.data.totalCount} onPage={setPage} />
            </>
          )}
        </section>
        {editor && (
          <ProductEditor
            key={initial?.id ?? 'new-product'}
            initial={initial}
            current={current}
            refresh={() => query.refetch()}
            close={() => setEditor(undefined)}
            saved={(item) => {
              setEditor((active) => active === editor ? undefined : active)
              setNotice(t('catalog.savedNotice', { name: item.name }))
            }}
          />
        )}
      </div>
    </div>
  )
}
