import { Plus, SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'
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
  const { page, setPage } = useOpsPage('page', 2147483647)
  const query = useStock(page)
  const [editor, setEditor] = useState<Editor>()
  const [notice, setNotice] = useState('')
  const initial = editor?.mode === 'edit' ? editor.stock : undefined
  const currentStockFor = (id: string) => query.isError ? undefined : query.data?.items.find((row) => row.productId === id)

  return <div className="ops-view">
    <PageHeader title="Stok idarəetməsi" description="Mövcud və ayrılmış stok saylarına baxın, düzəlişləri səbəblə qeyd edin.">
      <button className="button primary" type="button" onClick={() => { setEditor({ mode: 'create' }); setNotice('') }}><Plus size={18} /> İlkin stok əlavə et</button>
    </PageHeader>
    {notice && <p className="ops-success" role="status">{notice}</p>}
    <div className={editor ? 'ops-split ops-edit-split' : undefined}>
      <section className="panel ops-data-panel" aria-labelledby="inventory-ops-title">
        <div className="ops-section-head">
          <div><h2 id="inventory-ops-title">Stok balansları</h2><p className="ops-muted">Inventory xidmətinin cari qeydləri</p></div>
          <RefreshButton refreshing={query.isFetching} error={query.error} onRefresh={() => void query.refetch()} />
        </div>
        {query.isPending && <LoadingState />}
        {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
        {query.data && <>
          {!query.data.items.length ? <EmptyState title="Stok qeydi yoxdur" description="Aktiv məhsul üçün ilkin stok əlavə edin." /> :
            <><p id="inventory-table-hint" className="ops-scroll-hint">Digər sütunlar üçün cədvəli sağa sürüşdürün.</p>
            <div className="table-wrap" role="region" tabIndex={0} aria-label="Stok balansları cədvəli" aria-describedby="inventory-table-hint">
              <table className="data-table ops-table">
                <thead><tr><th scope="col">Məhsul ID-si</th><th scope="col">Mövcuddur</th><th scope="col">Ayrılıb</th><th scope="col">Versiya</th><th scope="col"><span className="sr-only">Düzəliş</span></th></tr></thead>
                <tbody>{query.data.items.map((row) => (
                  <tr key={row.productId}>
                    <th scope="row"><CopyId value={row.productId} label="Məhsul ID-sini kopyala" /></th>
                    <td className="ops-available">{numeric(row.availableQty)}</td>
                    <td>{numeric(row.reservedQty)}</td>
                    <td>{numeric(row.version)}</td>
                    <td><button type="button" className="ops-icon-button" aria-label={`${row.productId} stokunu düzəlt`} aria-pressed={initial?.productId === row.productId}
                      onClick={() => { setEditor({ mode: 'edit', stock: row }); setNotice('') }}><SlidersHorizontal size={17} /></button></td>
                  </tr>
                ))}</tbody>
              </table>
            </div></>}
          <Pagination page={query.data.page} pageSize={query.data.pageSize} totalCount={query.data.totalCount} onPage={setPage} />
        </>}
      </section>
      {editor && <StockEditor key={initial?.productId ?? 'initialize-stock'} initial={initial} activeStock={initial && currentStockFor(initial.productId)}
        currentStockFor={currentStockFor} refresh={() => query.refetch()} close={() => setEditor(undefined)} saved={(row) => {
          setEditor((active) => active === editor ? undefined : active)
          setNotice(`Stok yeniləndi. Mövcud miqdar: ${numeric(row.availableQty)}.`)
        }} />}
    </div>
  </div>
}
