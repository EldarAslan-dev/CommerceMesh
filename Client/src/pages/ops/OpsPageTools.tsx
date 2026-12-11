import { useEffect, useState, type FormEvent } from 'react'
import { RefreshCw, Search } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { useRetryWindow } from '@/features/gateway/hooks/useRetryWindow'

export function useOpsPage(key = 'page', limit = 100000) {
  const [params, setParams] = useSearchParams()
  const value = Number(params.get(key) ?? 1)
  const page = Number.isInteger(value) && value >= 1 && value <= limit ? value : 1
  return {
    params,
    page,
    setPage: (next: number) => setParams((current) => {
      const updated = new URLSearchParams(current)
      if (next <= 1) updated.delete(key)
      else updated.set(key, String(Math.min(next, limit)))
      return updated
    }),
    setFilter: (name: string, filter: string, replace = false) => setParams((current) => {
      const updated = new URLSearchParams(current)
      updated.delete(key)
      if (filter) updated.set(name, filter)
      else updated.delete(name)
      return updated
    }, { replace }),
  }
}

export function RefreshButton({ refreshing, onRefresh, error }: { refreshing: boolean; onRefresh: () => void; error?: unknown }) {
  const waiting = useRetryWindow(error)
  return <button type="button" className="button secondary" disabled={refreshing || waiting} onClick={onRefresh}>
    <RefreshCw size={16} /> {refreshing ? 'Yenilənir…' : 'Yenilə'}
  </button>
}

export function CatalogSearch({ search, onSearch, id }: { search: string; onSearch: (search: string) => void; id: string }) {
  const [entry, setEntry] = useState({ source: search, draft: search })
  const draft = entry.source === search ? entry.draft : search
  if (entry.source !== search) setEntry({ source: search, draft: search })
  useEffect(() => {
    if (draft.trim() === search) return
    const timer = window.setTimeout(() => onSearch(draft.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [draft, onSearch, search])

  function submit(event: FormEvent) {
    event.preventDefault()
    onSearch(draft.trim())
  }

  return <form onSubmit={submit} className="ops-search" role="search">
    <label className="input-group ops-field" htmlFor={id}>
      Ad və ya SKU ilə axtar
      <span className="ops-input-icon">
        <Search size={17} aria-hidden="true" />
        <input id={id} className="field" type="search" value={draft} onChange={(event) => setEntry({ source: search, draft: event.target.value })}
          maxLength={200} placeholder="Məhsulun adı və ya SKU" />
      </span>
    </label>
  </form>
}
