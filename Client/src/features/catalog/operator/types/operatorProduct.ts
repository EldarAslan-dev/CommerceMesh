import { z } from 'zod'
import { int64, timestamp, uuid } from '@/types/api'

export const operatorProduct = z.object({
  id: uuid,
  sku: z.string(),
  name: z.string(),
  description: z.string(),
  priceMinor: int64,
  currency: z.literal('AZN'),
  isActive: z.boolean(),
  version: int64,
  createdAt: timestamp,
  updatedAt: timestamp.nullable(),
})
export const productOption = operatorProduct.pick({ id: true, sku: true, name: true })
export type OperatorProduct = z.infer<typeof operatorProduct>
