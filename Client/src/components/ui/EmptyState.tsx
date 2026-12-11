import type { ReactNode } from 'react'
import { Inbox } from 'lucide-react'

export function EmptyState({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return <section className="state-box"><Inbox aria-hidden="true" /><h2>{title}</h2>
    {description && <p>{description}</p>}{children}
  </section>
}
