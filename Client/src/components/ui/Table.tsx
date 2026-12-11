import type { ReactNode } from 'react'

export function Table({ label, headings, children }: { label: string; headings: string[]; children: ReactNode }) {
  return <div className="table-wrap" tabIndex={0} role="region" aria-label={label}>
    <table className="data-table">
      <caption className="sr-only">{label}</caption>
      <thead><tr>{headings.map(heading => <th key={heading} scope="col">{heading}</th>)}</tr></thead>
      <tbody>{children}</tbody>
    </table>
  </div>
}
