import { CircleCheck, CircleDot, CircleX, Clock3, TriangleAlert } from 'lucide-react'

const icons = { success: CircleCheck, warning: TriangleAlert, danger: CircleX, neutral: CircleDot, active: Clock3 }
export function StatusBadge({ label, tone = 'neutral' }: { label: string; tone?: keyof typeof icons }) {
  const Icon = icons[tone]
  return <span className={`status-badge ${tone}`}><Icon size={15} aria-hidden="true" />{label}</span>
}
