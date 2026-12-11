import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import type { useAuth } from '@/features/auth/hooks/useAuth'
import { read, write } from '@/lib/api'
import { ApiError } from '@/lib/errors'
import { int64, pageSchema, timestamp, uuid } from '@/types/api'
import type { CheckoutBody } from './checkoutSchema'

type Session = NonNullable<ReturnType<typeof useAuth>['session']>

export const orderStatusSchema = z.enum(['Pending', 'StockReserved', 'Paid', 'Confirmed', 'Compensating', 'Failed'])
export type OrderStatus = z.infer<typeof orderStatusSchema>

const summarySchema = z.object({
  id: uuid,
  status: orderStatusSchema,
  totalMinor: int64,
  currency: z.string(),
  createdAt: timestamp,
})

const orderLineSchema = z.object({
  productId: uuid,
  nameSnapshot: z.string(),
  unitPriceMinor: int64,
  quantity: z.number().int(),
  lineTotalMinor: int64,
})

const orderSchema = summarySchema.extend({ lines: z.array(orderLineSchema) })
const acceptedSchema = summarySchema.pick({ id: true, status: true, totalMinor: true })

const timelineSchema = z.object({
  orderId: uuid,
  sequence: z.number().int(),
  type: z.string(),
  createdAt: timestamp,
  correlationId: uuid,
  eventId: uuid.nullable(),
  reason: z.string().nullable(),
})

export type OrderDetails = z.infer<typeof orderSchema>
export type TimelineEntry = z.infer<typeof timelineSchema>

export const orderLabels: Record<OrderStatus, string> = {
  Pending: 'Gözləmədə',
  StockReserved: 'Stok ayrılıb',
  Paid: 'Ödəniş tamamlanıb',
  Confirmed: 'Təsdiqlənib',
  Compensating: 'Kompensasiya gedir',
  Failed: 'Uğursuz',
}

export const orderDescriptions: Record<OrderStatus, string> = {
  Pending: 'Sifariş qəbul edilib. Stok yoxlamasının nəticəsi gözlənilir.',
  StockReserved: 'Anbar məhsulları ayırıb. Sınaq ödənişinin nəticəsi gözlənilir.',
  Paid: 'Sınaq ödənişi tamamlanıb. Anbar rezervi təsdiqlədikdən sonra sifariş tamamlanacaq.',
  Confirmed: 'Anbar rezervi təsdiqləyib və sifariş tamamlanıb.',
  Compensating: 'Sistem əvvəlki əməliyyatları geri qaytarır. Sifariş tələb olunan təsdiqləri gözləyir.',
  Failed: 'Sifariş tamamlanmadı. Aşağıdakı hadisələr sifarişin gedişini göstərir.',
}

export const orderTones = {
  Pending: 'neutral', StockReserved: 'active', Paid: 'active', Confirmed: 'success', Compensating: 'warning', Failed: 'danger',
} as const

export const terminal = (status?: OrderStatus) => status === 'Confirmed' || status === 'Failed'

export function useOrders(session: Session | null | undefined, status: OrderStatus | undefined, page: number) {
  return useQuery({
    queryKey: ['private', session?.user.id, 'orders', { status, page }] as const,
    queryFn: ({ signal }) => read('/orders/my', pageSchema(summarySchema), { session: session ?? undefined, signal, params: { status, page, pageSize: 20 } }),
    enabled: Boolean(session),
  })
}

function trackingInterval(error: unknown, failureCount: number, active: boolean) {
  if (!active) return false
  if (error instanceof ApiError) {
    if ([400, 401, 403, 404].includes(error.status ?? 0)) return false
    if (error.retryAt) return Math.max(2_000, error.retryAt - Date.now())
  }
  return 2_000 * 2 ** Math.min(failureCount, 4)
}

export function useOrder(session: Session | null | undefined, id: string | undefined) {
  return useQuery({
    queryKey: ['private', session?.user.id, 'order', id] as const,
    queryFn: ({ signal }) => read(`/orders/${id}`, orderSchema, { session: session ?? undefined, signal }),
    enabled: Boolean(session && id),
    refetchInterval: (query) => trackingInterval(query.state.error, query.state.fetchFailureCount, !terminal(query.state.data?.status)),
    retry: false,
  })
}

export function useOrderTimeline(session: Session | null | undefined, id: string | undefined, page: number, status?: OrderStatus) {
  return useQuery({
    queryKey: ['private', session?.user.id, 'orderTimeline', id, page] as const,
    queryFn: ({ signal }) => read(`/orders/${id}/timeline`, pageSchema(timelineSchema), { session: session ?? undefined, signal, params: { page, pageSize: 20 } }),
    enabled: Boolean(session && id && status),
    refetchInterval: (query) => trackingInterval(query.state.error, query.state.fetchFailureCount, Boolean(status && !terminal(status))),
    retry: false,
  })
}

export function acceptOrder(session: Session, body: CheckoutBody, key: string) {
  return write('post', '/orders', body, acceptedSchema, { session, headers: { 'Idempotency-Key': key } })
}
