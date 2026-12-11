import { z } from 'zod'
import { i18n } from '@/i18n/config'

export function buildAdjustmentFormSchema() {
  const t = (key: string) => i18n.t(key, { ns: 'operator' })
  return z.object({
    delta: z.string().trim().regex(/^-?\d+$/, t('inventory.validation.integerRequired')).refine((value) => {
      const amount = Number(value)
      return Number.isInteger(amount) && amount !== 0 && amount >= -2147483648 && amount <= 2147483647
    }, t('inventory.validation.nonZero32')),
    reason: z.string().max(500, t('inventory.validation.reasonMax')).trim().min(1, t('inventory.validation.reasonRequired')),
  })
}

export type AdjustmentForm = z.infer<ReturnType<typeof buildAdjustmentFormSchema>>
