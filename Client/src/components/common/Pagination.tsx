import { ChevronLeft, ChevronRight } from 'lucide-react'
import { numeric } from '@/lib/format'

export function Pagination({ page, pageSize, totalCount, onPage }: {
  page: number; pageSize: number; totalCount: bigint; onPage: (page: number) => void
}) {
  const size = BigInt(pageSize)
  const pages = (totalCount + size - 1n) / size
  if (pages <= 1n && page === 1) return null
  return <nav className="pagination" aria-label="Səhifələmə">
    <button className="icon-button" type="button" onClick={() => onPage(page - 1)} disabled={page <= 1}
      aria-label="Əvvəlki səhifə"><ChevronLeft /></button>
    <span>Səhifə {numeric(page)} / {numeric(pages || 1n)}</span>
    <button className="icon-button" type="button" onClick={() => onPage(page + 1)} disabled={BigInt(page) >= pages}
      aria-label="Növbəti səhifə"><ChevronRight /></button>
  </nav>
}
