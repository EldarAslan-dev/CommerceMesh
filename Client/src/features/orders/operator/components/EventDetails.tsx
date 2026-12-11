import { useState } from 'react'
import { Check, Copy, CornerDownRight, History } from 'lucide-react'
import { Link } from 'react-router-dom'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { dateTime } from '@/lib/format'
import type { EventEntry } from '../types/operatorOrders'
import { eventLabel, eventTone } from './orderLabels'

export function CopyId({ value, label }: { value?: string | null; label: string }) {
  const [result, setResult] = useState<{ value: string; succeeded: boolean }>()
  const copied = result?.value === value && result?.succeeded
  const failed = result?.value === value && !result?.succeeded

  async function copy(id: string) {
    try {
      await navigator.clipboard.writeText(id)
      setResult({ value: id, succeeded: true })
    } catch {
      setResult({ value: id, succeeded: false })
    }
  }

  if (!value) return <span className="ops-muted">—</span>

  return <span className="ops-copy">
    <code>{value}</code>
    <button className="ops-icon-button" type="button" title={label} aria-label={label} onClick={() => void copy(value)}>
      {copied ? <Check size={15} /> : <Copy size={15} />}
    </button>
    <span className="sr-only" role="status">{copied ? 'Kopyalandı' : failed ? 'Kopyalama mümkün olmadı' : ''}</span>
  </span>
}

export function EventDetails({ entry }: { entry?: EventEntry }) {
  if (!entry) return <aside className="panel ops-inspector ops-inspector-empty">
    <History size={24} aria-hidden="true" /><h2>Hadisə detalları</h2><p>Məlumatı açmaq üçün siyahıdan hadisə seçin.</p>
  </aside>

  return <aside className="panel ops-inspector" aria-label="Hadisə detalları">
    <div className="ops-panel-head">
      <StatusBadge label={`№ ${entry.sequence}`} tone={eventTone(entry.type)} />
      <h2>{eventLabel(entry.type)}</h2>
      <p className="ops-muted">{entry.type}</p>
    </div>
    <dl className="ops-key-values">
      <div><dt>Qeyd vaxtı</dt><dd><time dateTime={entry.createdAt}>{dateTime(entry.createdAt)}</time></dd></div>
      <div><dt>Sifariş ID-si</dt><dd><CopyId value={entry.orderId} label="Sifariş ID-sini kopyala" /></dd></div>
      <div><dt>Korrelyasiya ID-si</dt><dd><CopyId value={entry.correlationId} label="Korrelyasiya ID-sini kopyala" /></dd></div>
      <div><dt>Hadisə ID-si</dt><dd><CopyId value={entry.eventId} label="Hadisə ID-sini kopyala" /></dd></div>
      {entry.reason && <div><dt>Qeydə alınmış səbəb</dt><dd className="ops-reason">{entry.reason}</dd></div>}
    </dl>
    <Link className="button secondary" to={`/ops/sagas/${entry.orderId}`}><CornerDownRight size={16} /> Saga detallarına keç</Link>
  </aside>
}
