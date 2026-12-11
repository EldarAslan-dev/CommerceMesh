import { z } from 'zod'
import { int64, timestamp, uuid } from '@/types/api'

export const sagaStep = z.enum(['AwaitingStock', 'AwaitingPayment', 'AwaitingCommit', 'Compensating', 'Confirmed', 'Failed'])
export const orderStatus = z.enum(['Pending', 'StockReserved', 'Paid', 'Confirmed', 'Compensating', 'Failed'])
export const sagaSchema = z.object({
  orderId: uuid,
  step: sagaStep,
  status: orderStatus,
  deadlineAt: timestamp,
  reservationId: uuid.nullable(),
  paymentId: uuid.nullable(),
  lastEventId: uuid.nullable(),
  failureCode: z.string().nullable(),
  version: int64,
  awaitingRelease: z.boolean(),
  awaitingRefund: z.boolean(),
})
export const eventSchema = z.object({
  orderId: uuid,
  sequence: z.number().int().positive(),
  type: z.string(),
  createdAt: timestamp,
  correlationId: uuid,
  eventId: uuid.nullable(),
  reason: z.string().nullable(),
})
export const retryResult = z.object({ orderId: uuid, version: int64 })
export type Saga = z.infer<typeof sagaSchema>
export type EventEntry = z.infer<typeof eventSchema>
export type SagaStep = z.infer<typeof sagaStep>
