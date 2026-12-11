import { useId } from 'react'
import type { InputHTMLAttributes, ReactNode } from 'react'

export function Input({ label, error, hint, id, ...props }: InputHTMLAttributes<HTMLInputElement> &
  { label: string; error?: string; hint?: ReactNode }) {
  const generated = useId()
  const inputId = id ?? generated
  return <div className="input-group">
    <label htmlFor={inputId}>{label}</label>
    <input id={inputId} className="field" aria-invalid={Boolean(error)}
      aria-describedby={error || hint ? `${inputId}-note` : undefined} {...props} />
    {(error || hint) && <small id={`${inputId}-note`} className={error ? 'field-error' : 'muted'}>{error ?? hint}</small>}
  </div>
}
