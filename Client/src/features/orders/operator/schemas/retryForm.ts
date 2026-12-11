import { z } from 'zod'
import { i18n } from '@/i18n/config'

export function buildRetryFormSchema() {
  return z.object({
    reason: z.string()
      .max(500, i18n.t('sagaDetail.validation.reasonMax', { ns: 'operator' }))
      .trim()
      .min(1, i18n.t('sagaDetail.validation.reasonRequired', { ns: 'operator' })),
  })
}

export type RetryForm = z.infer<ReturnType<typeof buildRetryFormSchema>>
