import type { SagaStep } from '../types/operatorOrders'

export const stepLabels: Record<SagaStep, string> = {
  AwaitingStock: 'Stok gözlənilir',
  AwaitingPayment: 'Ödəniş gözlənilir',
  AwaitingCommit: 'Stok təsdiqi gözlənilir',
  Compensating: 'Kompensasiya gedir',
  Confirmed: 'Təsdiqlənib',
  Failed: 'Uğursuz',
}
export const statusLabels = {
  Pending: 'Gözləyir',
  StockReserved: 'Stok ayrılıb',
  Paid: 'Ödənilib',
  Compensating: 'Kompensasiya gedir',
  Confirmed: 'Təsdiqlənib',
  Failed: 'Uğursuz',
}
const eventLabels: Record<string, string> = {
  OrderCreated: 'Sifariş yaradıldı',
  StockReserved: 'Stok ayrıldı',
  StockRejected: 'Stok ayrılmadı',
  ReservationCommitted: 'Stok təsdiqləndi',
  ReservationCommitRejected: 'Stok təsdiqi rədd edildi',
  ReservationReleased: 'Stok sərbəst buraxıldı',
  PaymentSucceeded: 'Sınaq ödənişi qəbul edildi',
  PaymentFailed: 'Sınaq ödənişi rədd edildi',
  PaymentRefunded: 'Sınaq ödənişi geri qaytarıldı',
  CompensationStarted: 'Kompensasiya başladı',
  CompensationRetryExhausted: 'Kompensasiya cəhdləri bitdi',
  StepRetried: 'Mərhələ təkrar icra edildi',
  OperatorRetry: 'Operator təkrar icra istədi',
  RejectedDeferredEvent: 'Gözlədilən hadisə rədd edildi',
}

export function eventLabel(type: string): string {
  if (type.startsWith('Deferred:')) return `Gözlədildi · ${eventLabel(type.slice(9))}`
  if (type.startsWith('Late:')) return `Gecikmiş hadisə · ${eventLabel(type.slice(5))}`
  return eventLabels[type] ?? type
}

export function stepTone(step: SagaStep) {
  if (step === 'Confirmed') return 'success'
  if (step === 'Failed') return 'danger'
  if (step === 'Compensating') return 'warning'
  return 'active'
}

export function eventTone(type: string) {
  if (/Failed|Rejected|Exhausted/.test(type)) return 'danger'
  if (/Compensation|Deferred|Late|Retry|Retried/.test(type)) return 'warning'
  if (/Released|Refunded|Committed|Succeeded/.test(type)) return 'success'
  return 'active'
}
