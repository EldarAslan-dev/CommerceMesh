import { z } from 'zod'
import { int64, uuid } from '@/types/api'

export const stockSchema = z.object({
  productId: uuid,
  availableQty: int64,
  reservedQty: int64,
  version: int64,
})
export type Stock = z.infer<typeof stockSchema>
