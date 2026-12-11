import { BadgeCheck, CircleX } from 'lucide-react'
import type { Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'

export const paymentScenarioSchema = z.enum(['Success', 'Decline'])
export type PaymentScenario = z.infer<typeof paymentScenarioSchema>

export function PaymentScenarioPicker({ value, disabled, error, inputRef, onChange }: {
  value?: PaymentScenario
  disabled: boolean
  error?: string
  inputRef?: Ref<HTMLInputElement>
  onChange: (scenario: PaymentScenario) => void
}) {
  const { t } = useTranslation('storefront')
  const scenarios = [
    {
      value: 'Success' as const,
      title: t('checkout.scenarioSuccessTitle'),
      detail: t('checkout.scenarioSuccessDetail'),
      icon: BadgeCheck,
    },
    {
      value: 'Decline' as const,
      title: t('checkout.scenarioDeclineTitle'),
      detail: t('checkout.scenarioDeclineDetail'),
      icon: CircleX,
    },
  ]

  return (
    <fieldset
      className="scenario-picker"
      disabled={disabled}
      aria-describedby={error ? 'scenario-help scenario-error' : 'scenario-help'}
    >
      <legend>{t('checkout.scenarioLegend')}</legend>
      <p id="scenario-help">{t('checkout.scenarioHelp')}</p>
      <div className="scenario-options">
        {scenarios.map(({ value: scenario, title, detail, icon: Icon }) => (
          <label className="scenario-option" key={scenario} data-scenario={scenario}>
            <input
              type="radio"
              name="sandboxPaymentScenario"
              value={scenario}
              checked={scenario === value}
              data-testid={`scenario-${scenario}`}
              ref={scenario === 'Success' ? inputRef : undefined}
              onChange={() => onChange(scenario)}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'scenario-error' : undefined}
              required
            />
            <Icon aria-hidden="true" size={19} />
            <span>
              <strong>{title}</strong>
              <small>{detail}</small>
            </span>
          </label>
        ))}
      </div>
      {error && <p className="customer-field-error" id="scenario-error" role="alert">{error}</p>}
    </fieldset>
  )
}
