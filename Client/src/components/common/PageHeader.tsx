import type { ReactNode } from 'react'

export function PageHeader({ title, eyebrow, description, children }:
  { title: string; eyebrow?: string; description?: string; children?: ReactNode }) {
  return <header className="page-header">
    <div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h1>{title}</h1>{description && <p>{description}</p>}</div>
    {children && <div className="page-actions">{children}</div>}
  </header>
}
