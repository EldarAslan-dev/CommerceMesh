import { z } from 'zod'
import { timestamp } from '@/types/api'

export const serviceHealthSchema = z.object({
  service: z.enum(['Catalog', 'Orders', 'Inventory', 'Payment']),
  status: z.enum(['Ready', 'Unavailable']),
  observedAt: timestamp,
})
export type ServiceId = z.infer<typeof serviceHealthSchema>['service']
