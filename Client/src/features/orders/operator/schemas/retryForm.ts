import { z } from 'zod'

export const retryForm = z.object({
  reason: z.string().max(500, 'Ən çox 500 işarə yazın.').trim().min(1, 'Səbəbi daxil edin.'),
})
export type RetryForm = z.infer<typeof retryForm>
