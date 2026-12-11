import { i18n } from '@/i18n/config'

export class ApiError extends Error {
  readonly code?: string
  readonly traceId?: string
  readonly fields?: Record<string, string[]>

  constructor(readonly status: number, payload?: unknown, readonly retryAt?: number) {
    super('CommerceMesh request failed')
    if (payload && typeof payload === 'object') {
      const record = payload as Record<string, unknown>
      if (typeof record.code === 'string') this.code = record.code
      if (typeof record.traceId === 'string') this.traceId = record.traceId
      if (record.errors && typeof record.errors === 'object' && !Array.isArray(record.errors)) {
        const parsed: Record<string, string[]> = {}
        for (const [key, value] of Object.entries(record.errors as Record<string, unknown>)) {
          if (Array.isArray(value) && value.every((item): item is string => typeof item === 'string')) {
            parsed[key] = value
          }
        }
        if (Object.keys(parsed).length > 0) this.fields = parsed
      }
    }
  }
}

const codeKeys: Record<string, string> = {
  idempotency_conflict: 'errors.idempotencyConflict',
  validation_error: 'errors.badRequest',
  invalid_credentials: 'errors.unauthorized',
  forbidden: 'errors.forbidden',
  not_found: 'errors.notFound',
  conflict: 'errors.conflict',
  business_rule_violation: 'errors.unprocessable',
  rate_limited: 'errors.rateLimited',
  unavailable: 'errors.unavailable',
  unexpected_error: 'errors.fallback',
}

const statusKeys: Record<number, string> = {
  0: 'errors.network',
  400: 'errors.badRequest',
  401: 'errors.unauthorized',
  403: 'errors.forbidden',
  404: 'errors.notFound',
  409: 'errors.conflict',
  422: 'errors.unprocessable',
  429: 'errors.rateLimited',
  503: 'errors.unavailable',
}

export function errorMessage(error: unknown) {
  if (error instanceof ApiError) {
    const codeKey = error.code ? codeKeys[error.code] : undefined
    if (codeKey) return i18n.t(codeKey, { ns: 'common' })
    const statusKey = statusKeys[error.status]
    if (statusKey) return i18n.t(statusKey, { ns: 'common' })
    return i18n.t('errors.fallback', { ns: 'common' })
  }
  return i18n.t('errors.unexpected', { ns: 'common' })
}
