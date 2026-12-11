import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import '@/i18n/config'
import { changeLocale } from '@/i18n/config'
import { ApiError } from './errors'
import { compareText, money } from './format'
import { readJson, writeJson } from './json'
import { int64 } from '@/types/api'
import { safeReturnTo } from '@/constants/routes'
import { ErrorState } from '@/components/ui/ErrorState'
import { buildAuthSchemas } from '@/features/auth/schemas/credentials'
import { clearCheckoutAttempt, finishCheckoutAttempt, getCheckoutAttempt, startCheckoutAttempt } from '@/features/orders/customer/checkoutAttempt'

afterEach(async () => {
  cleanup()
  clearCheckoutAttempt()
  await changeLocale('en')
})

describe('client contract', () => {
  it('round trips PostgreSQL int64 values as JSON numbers and formats AZN via Intl in en and az', () => {
    const value = int64.parse(readJson('9223372036854775807'))
    expect(writeJson({ priceMinor: value })).toBe('{"priceMinor":9223372036854775807}')
    expect(money(value, 'AZN', 'en')).toMatch(/\.07 AZN$/)
    expect(money(value, 'AZN', 'az')).toMatch(/,07 AZN$/)
    expect(int64.safeParse(9223372036854775808n).success).toBe(false)
    expect(compareText('Alpha', 'beta', 'en')).toBeLessThan(0)
  })

  it('accepts seeded GUIDs and safe numeric versions', async () => {
    const { uuid } = await import('@/types/api')
    expect(uuid.safeParse('10000000-0000-0000-0000-000000000001').success).toBe(true)
    expect(int64.parse(readJson('3'))).toBe(3n)
  })

  it('keeps internal locations and rejects unsafe sign-in redirects', () => {
    expect(safeReturnTo('/ops/events?orderId=a#event')).toBe('/ops/events?orderId=a#event')
    for (const path of ['//example.test', '/\\example.test', 'https://example.test', '/login?returnTo=/orders']) {
      expect(safeReturnTo(path)).toBeNull()
    }
  })

  it('validates UTF-8 registration password bounds without rejecting ordinary login input', () => {
    const { credentials, registration } = buildAuthSchemas()
    const values = { fullName: 'Sınaq Müştərisi', email: 'customer@example.test', password: 'ə'.repeat(37) }
    expect(registration.safeParse(values).success).toBe(false)
    expect(registration.safeParse({ ...values, password: 'ə'.repeat(36) }).success).toBe(true)
    expect(credentials.safeParse({ ...values, password: 'short' }).success).toBe(true)
  })

  it('freezes an unresolved checkout for the same user and consumes it once', () => {
    const body = { lines: [{ productId: '10000000-0000-0000-0000-000000000001', quantity: 1 }],
      sandboxPaymentScenario: 'Success' as const }
    const attempt = startCheckoutAttempt('a', body)
    clearCheckoutAttempt('a')
    expect(startCheckoutAttempt('a', { ...body, sandboxPaymentScenario: 'Decline' })).toEqual(attempt)
    expect(getCheckoutAttempt('b')).toBeUndefined()
    expect(finishCheckoutAttempt('a', attempt.key)).toBe(true)
    expect(finishCheckoutAttempt('a', attempt.key)).toBe(false)
    startCheckoutAttempt('a', body)
    clearCheckoutAttempt('b')
    expect(getCheckoutAttempt('a')).toBeUndefined()
  })

  it('shows a safe server error without leaking raw server titles and retries through the visible control', () => {
    const retry = vi.fn()
    render(<MemoryRouter><ErrorState error={new ApiError(503, {
      title: 'Internal detail hidden', traceId: 'test-trace',
    })} onRetry={retry} /></MemoryRouter>)
    expect(screen.getByRole('alert').textContent).toContain('test-trace')
    expect(screen.queryByText('Internal detail hidden')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(retry).toHaveBeenCalledOnce()
  })
})
