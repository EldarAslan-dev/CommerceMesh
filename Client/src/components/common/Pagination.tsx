import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { numeric } from '@/lib/format'

export function Pagination({ page, pageSize, totalCount, onPage }: {
  page: number; pageSize: number; totalCount: bigint; onPage: (page: number) => void
}) {
  const { t } = useTranslation('common')
  const size = BigInt(pageSize)
  const pages = (totalCount + size - 1n) / size
  if (pages <= 1n && page === 1) return null
  return (
    <nav className="pagination" aria-label={t('states.paginationNav')}>
      <button
        className="icon-button"
        type="button"
        onClick={() => onPage(page - 1)}
        disabled={page <= 1}
        aria-label={t('actions.previousPage')}
      >
        <ChevronLeft aria-hidden="true" />
      </button>
      <span>{t('states.pageOf', { page: numeric(page), total: numeric(pages || 1n) })}</span>
      <button
        className="icon-button"
        type="button"
        onClick={() => onPage(page + 1)}
        disabled={BigInt(page) >= pages}
        aria-label={t('actions.nextPage')}
      >
        <ChevronRight aria-hidden="true" />
      </button>
    </nav>
  )
}
