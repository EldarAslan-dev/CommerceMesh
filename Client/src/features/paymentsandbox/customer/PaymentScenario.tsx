import { BadgeCheck, CircleX } from 'lucide-react'
import type { Ref } from 'react'
import { z } from 'zod'

export const paymentScenarioSchema = z.enum(['Success', 'Decline'])
export type PaymentScenario = z.infer<typeof paymentScenarioSchema>

const scenarios = [
  { value: 'Success', title: 'Uğurlu ödəniş', detail: 'Sistem rezervi təsdiqləyir.', icon: BadgeCheck },
  { value: 'Decline', title: 'Rədd edilmiş ödəniş', detail: 'Sistem rezervi geri qaytarır.', icon: CircleX },
] as const

export function PaymentScenarioPicker({ value, disabled, error, inputRef, onChange }: {
  value?: PaymentScenario
  disabled: boolean
  error?: string
  inputRef?: Ref<HTMLInputElement>
  onChange: (scenario: PaymentScenario) => void
}) {
  return (
    <fieldset className="scenario-picker" disabled={disabled} aria-describedby={error ? 'scenario-help scenario-error' : 'scenario-help'}>
      <legend>Ödəniş ssenarisi</legend>
      <p id="scenario-help">Sınaq mühiti. Kart məlumatı tələb olunmur və real ödəniş aparılmır.</p>
      <div className="scenario-options">
        {scenarios.map(({ value: scenario, title, detail, icon: Icon }) => (
          <label className="scenario-option" key={scenario}>
            <input type="radio" name="sandboxPaymentScenario" value={scenario} checked={scenario === value}
              ref={scenario === 'Success' ? inputRef : undefined} onChange={() => onChange(scenario)}
              aria-invalid={Boolean(error)} aria-describedby={error ? 'scenario-error' : undefined} required />
            <Icon aria-hidden="true" size={19} />
            <span><strong>{title}</strong><small>{detail}</small></span>
          </label>
        ))}
      </div>
      {error && <p className="customer-field-error" id="scenario-error" role="alert">{error}</p>}
    </fieldset>
  )
}
