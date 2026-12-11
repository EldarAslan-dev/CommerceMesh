import { i18n } from '@/i18n/config'
import type { SagaStep } from '../types/operatorOrders'

export function stepLabel(step: string) {
  return i18n.t(`steps.${step}`, { ns: 'operator', defaultValue: step })
}

export function statusLabel(status: string) {
  return i18n.t(`orderStatus.${status}`, { ns: 'common', defaultValue: status })
}

export function eventLabel(type: string): string {
  if (type.startsWith('Deferred:')) {
    return i18n.t('events.deferredPrefix', { ns: 'common', label: eventLabel(type.slice(9)) })
  }
  if (type.startsWith('Late:')) {
    return i18n.t('events.latePrefix', { ns: 'common', label: eventLabel(type.slice(5)) })
  }
  return i18n.t(`events.${type}`, { ns: 'common', defaultValue: type })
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
