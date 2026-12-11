import { Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { PageHeader } from '@/components/common/PageHeader'
import { Pagination } from '@/components/common/Pagination'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { LoadingState } from '@/components/ui/LoadingState'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { ProductEditor } from '@/features/catalog/operator/components/ProductEditor'
import { useOperatorCatalog } from '@/features/catalog/operator/hooks/useOperatorCatalog'
import type { OperatorProduct } from '@/features/catalog/operator/types/operatorProduct'
import { dateTime, money } from '@/lib/format'
import { CatalogSearch, RefreshButton, useOpsPage } from './OpsPageTools'
import './ops.css'

type Editor = { mode: 'create' } | { mode: 'edit'; product: OperatorProduct }

export default function CatalogPage() {
  const { page, params, setPage, setFilter } = useOpsPage('page', 2147483647)
  const search = params.get('search')?.replaceAll('\u0000', '').slice(0, 200) ?? ''
  const query = useOperatorCatalog(page, search)
  const [editor, setEditor] = useState<Editor>()
  const [notice, setNotice] = useState('')
  const initial = editor?.mode === 'edit' ? editor.product : undefined
  const current = initial && !query.isError ? query.data?.items.find((item) => item.id === initial.id) : undefined

  return <div className="ops-view">
    <PageHeader title="Kataloq idarəetməsi" description="Məhsulları, qiymətləri və açıq kataloqda görünüşü idarə edin.">
      <button className="button primary" type="button" onClick={() => { setEditor({ mode: 'create' }); setNotice('') }}><Plus size={18} /> Yeni məhsul</button>
    </PageHeader>
    {notice && <p className="ops-success" role="status">{notice}</p>}
    <div className={editor ? 'ops-split ops-edit-split' : undefined}>
      <section className="panel ops-data-panel" aria-labelledby="catalog-ops-title">
        <div className="ops-section-head">
          <div><h2 id="catalog-ops-title">Məhsul siyahısı</h2><p className="ops-muted">Aktiv və passiv məhsullar</p></div>
          <RefreshButton refreshing={query.isFetching} error={query.error} onRefresh={() => void query.refetch()} />
        </div>
        <div className="toolbar ops-toolbar">
          <CatalogSearch id="operator-catalog-search" search={search} onSearch={(value) => setFilter('search', value, true)} />
        </div>
        {query.isPending && <LoadingState />}
        {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
        {query.data && <>
          {!query.data.items.length ? <EmptyState title="Məhsul tapılmadı" description="Axtarış ifadəsini dəyişin və ya yeni məhsul yaradın." /> :
            <><p id="catalog-table-hint" className="ops-scroll-hint">Digər sütunlar üçün cədvəli sağa sürüşdürün.</p>
            <div className="table-wrap" role="region" tabIndex={0} aria-label="Operator kataloqu cədvəli" aria-describedby="catalog-table-hint">
              <table className="data-table ops-table">
                <thead><tr><th scope="col">Məhsul</th><th scope="col">Qiymət</th><th scope="col">Görünüş</th><th scope="col">Son dəyişiklik</th><th scope="col"><span className="sr-only">Redaktə</span></th></tr></thead>
                <tbody>{query.data.items.map((item) => (
                  <tr key={item.id}>
                    <th scope="row"><span className="ops-row-name">{item.name}<code>{item.sku}</code></span></th>
                    <td>{money(item.priceMinor, item.currency)}</td>
                    <td><StatusBadge label={item.isActive ? 'Aktiv' : 'Passiv'} tone={item.isActive ? 'success' : 'neutral'} /></td>
                    <td><time dateTime={item.updatedAt ?? item.createdAt}>{dateTime(item.updatedAt ?? item.createdAt)}</time></td>
                    <td><button type="button" className="ops-icon-button" aria-label={`${item.name} məhsulunu redaktə et`}
                      aria-pressed={initial?.id === item.id}
                      onClick={() => { setEditor({ mode: 'edit', product: item }); setNotice('') }}><Pencil size={17} /></button></td>
                  </tr>
                ))}</tbody>
              </table>
            </div></>}
          <Pagination page={query.data.page} pageSize={query.data.pageSize} totalCount={query.data.totalCount} onPage={setPage} />
        </>}
      </section>
      {editor && <ProductEditor key={initial?.id ?? 'new-product'} initial={initial} current={current} refresh={() => query.refetch()}
        close={() => setEditor(undefined)} saved={(item) => {
          setEditor((active) => active === editor ? undefined : active)
          setNotice(`Məhsul saxlanıldı: ${item.name}.`)
        }} />}
    </div>
  </div>
}
