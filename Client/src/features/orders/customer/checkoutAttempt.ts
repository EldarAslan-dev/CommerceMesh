import type { CheckoutBody } from './checkoutSchema'

type CheckoutAttempt = { ownerId: string; key: string; body: CheckoutBody }

let attempt: CheckoutAttempt | undefined

export function getCheckoutAttempt(ownerId: string) {
  return attempt?.ownerId === ownerId ? attempt : undefined
}

export function clearCheckoutAttempt(nextOwnerId?: string) {
  if (attempt?.ownerId !== nextOwnerId) attempt = undefined
}

export function startCheckoutAttempt(ownerId: string, body: CheckoutBody) {
  const existing = getCheckoutAttempt(ownerId)
  if (existing) return existing
  attempt = { ownerId, key: crypto.randomUUID(), body: structuredClone(body) }
  return attempt
}

export function finishCheckoutAttempt(ownerId: string, key: string) {
  if (attempt?.ownerId !== ownerId || attempt.key !== key) return false
  attempt = undefined
  return true
}
