import { z } from 'zod'

export const adjustmentForm = z.object({
  delta: z.string().trim().regex(/^-?\d+$/, 'Tam ədəd daxil edin.').refine((value) => {
    const amount = Number(value)
    return Number.isInteger(amount) && amount !== 0 && amount >= -2147483648 && amount <= 2147483647
  }, 'Sıfırdan fərqli, 32 bit diapazonunda tam ədəd daxil edin.'),
  reason: z.string().max(500, 'Ən çox 500 işarə yazın.').trim().min(1, 'Səbəbi daxil edin.'),
})
export type AdjustmentForm = z.infer<typeof adjustmentForm>
