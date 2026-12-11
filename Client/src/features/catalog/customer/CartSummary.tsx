import { ReceiptText } from 'lucide-react'
import type { ReactNode } from 'react'
import { money } from '@/lib/format'

export function CartSummary({ count, preview, children }: { count: number; preview?: bigint; children?: ReactNode }) {
  return (
    <aside className="customer-summary" aria-label="Sifariş xülasəsi">
      <div className="customer-summary-heading"><ReceiptText size={22} aria-hidden="true" /><h2>Sifariş xülasəsi</h2></div>
      <dl>
        <div><dt>Məhsul sayı</dt><dd>{count}</dd></div>
        <div className="customer-summary-total"><dt>Təxmini cəm</dt><dd>{preview === undefined ? '—' : money(preview)}</dd></div>
      </dl>
      <p>Yekun məbləği sifariş xidməti təsdiqləyir.</p>
      {children}
    </aside>
  )
}
