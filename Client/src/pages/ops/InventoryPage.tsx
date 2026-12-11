import { Plus, SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PageHeader } from '@/components/common/PageHeader'
import { Pagination } from '@/components/common/Pagination'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { LoadingState } from '@/components/ui/LoadingState'
import { CopyId } from '@/features/orders/operator/components/EventDetails'
import { StockEditor } from '@/features/inventory/components/StockEditor'
import { useStock } from '@/features/inventory/hooks/useStock'
import type { Stock } from '@/features/inventory/types/stock'
import { numeric } from '@/lib/format'
import { RefreshButton, useOpsPage } from './OpsPageTools'
import './ops.css'

type Editor = { mode: 'create' } | { mode: 'edit'; stock: Stock }

export default function InventoryPage() {
  const { t } = useTranslation('operator')
  const { page, setPage } = useOpsPage('page', 2147483647)
  const query = useStock(page)
  const [editor, setEditor] = useState<Editor>()
  const [notice, setNotice] = useState('')
  const initial = editor?.mode === 'edit' ? editor.stock : undefined
  const currentStockFor = (id: string) => query.isError ? undefined : query.data?.items.find((row) => row.productId === id)
  const items = query.data?.items ?? []
  const availablePageTotal = items.reduce((sum, row) => sum + row.availableQty, 0n)
  const reservedPageTotal = items.reduce((sum, row) => sum + row.reservedQty, 0n)

  return (
    <div className="ops-view">
      <PageHeader title={t('inventory.title')} description={t('inventory.subtitle')}>
        <button
          className="button primary"
          type="button"
          data-testid="ops-init-stock"
          onClick={() => { setEditor({ mode: 'create' }); setNotice('') }}
        >
          <Plus size={18} aria-hidden="true" /> {t('inventory.initStock')}
        </button>
      </PageHeader>
      {notice && <p className="ops-success" role="status" data-testid="stock-saved-notice">{notice}</p>}
      {query.data && (
        <section className="ops-metrics" aria-label={t('inventory.listHeading')}>
          <div className="ops-metric-card" data-tone="accent">
            <span className="ops-metric-label">{t('inventory.metricTotal')}</span>
            <strong className="ops-metric-value">{numeric(query.data.totalCount)}</strong>
          </div>
          <div className="ops-metric-card" data-tone="success">
            <span className="ops-metric-label">{t('inventory.metricAvailablePage')}</span>
            <strong className="ops-metric-value">{numeric(availablePageTotal)}</strong>
          </div>
          <div className="ops-metric-card" data-tone="warning">
            <span className="ops-metric-label">{t('inventory.metricReservedPage')}</span>
            <strong className="ops-metric-value">{numeric(reservedPageTotal)}</strong>
          </div>
        </section>
      )}
      <div className={editor ? 'ops-split ops-edit-split' : undefined}>
        <section className="panel ops-data-panel" aria-labelledby="inventory-ops-title">
          <div className="ops-section-head">
            <div>
              <h2 id="inventory-ops-title">{t('inventory.listHeading')}</h2>
              <p className="ops-muted">{t('inventory.listSubtitle')}</p>
            </div>
            <RefreshButton refreshing={query.isFetching} error={query.error} onRefresh={() => void query.refetch()} />
          </div>
          {query.isPending && <LoadingState />}
          {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
          {query.data && (
            <>
              {!query.data.items.length ? (
                <EmptyState title={t('inventory.emptyTitle')} description={t('inventory.emptyDescription')} />
              ) : (
                <>
                  <div className="table-wrap ops-desktop-table" role="region" tabIndex={0} aria-label={t('inventory.tableAria')}>
                    <table className="data-table ops-table">
                      <thead>
                        <tr>
                          <th scope="col">{t('inventory.colProductId')}</th>
                          <th scope="col">{t('inventory.colAvailable')}</th>
                          <th scope="col">{t('inventory.colReserved')}</th>
                          <th scope="col">{t('inventory.colVersion')}</th>
                          <th scope="col"><span className="sr-only">{t('inventory.colAdjust')}</span></th>
                        </tr>
                      </thead>
                      <tbody>
                        {query.data.items.map((row) => (
                          <tr key={row.productId}>
                            <th scope="row"><CopyId value={row.productId} label={t('inventory.copyProductIdAria')} /></th>
                            <td className="ops-available">{numeric(row.availableQty)}</td>
                            <td>{numeric(row.reservedQty)}</td>
                            <td>{numeric(row.version)}</td>
                            <td>
                              <button
                                type="button"
                                className="ops-icon-button"
                                data-testid={`adjust-stock-${row.productId}`}
                                aria-label={t('inventory.adjustAria', { id: row.productId })}
                                aria-pressed={initial?.productId === row.productId}
                                onClick={() => { setEditor({ mode: 'edit', stock: row }); setNotice('') }}
                              >
                                <SlidersHorizontal size={17} aria-hidden="true" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <ul className="ops-mobile-cards" aria-label={t('inventory.listHeading')}>
                    {query.data.items.map((row) => (
                      <li key={row.productId} className="ops-mobile-card">
                        <div className="ops-mobile-card-head">
                          <code>{row.productId.slice(0, 8)}…</code>
                          <button
                            type="button"
                            className="ops-icon-button"
                            aria-label={t('inventory.adjustAria', { id: row.productId })}
                            aria-pressed={initial?.productId === row.productId}
                            onClick={() => { setEditor({ mode: 'edit', stock: row }); setNotice('') }}
                          >
                            <SlidersHorizontal size={17} aria-hidden="true" />
                          </button>
                        </div>
                        <div className="ops-mobile-card-meta">
                          <div><span>{t('inventory.colAvailable')}</span><strong className="ops-available">{numeric(row.availableQty)}</strong></div>
                          <div><span>{t('inventory.colReserved')}</span><strong>{numeric(row.reservedQty)}</strong></div>
                          <div><span>{t('inventory.colVersion')}</span><strong>{numeric(row.version)}</strong></div>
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
          <StockEditor
            key={initial?.productId ?? 'initialize-stock'}
            initial={initial}
            activeStock={initial && currentStockFor(initial.productId)}
            currentStockFor={currentStockFor}
            refresh={() => query.refetch()}
            close={() => setEditor(undefined)}
            saved={(row) => {
              setEditor((active) => active === editor ? undefined : active)
              setNotice(t('inventory.savedNotice', { available: numeric(row.availableQty) }))
            }}
          />
        )}
      </div>
    </div>
  )
}
