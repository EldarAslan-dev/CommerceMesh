import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from './errors'
import { money } from './format'
import { readJson, writeJson } from './json'
import { int64 } from '@/types/api'
import { safeReturnTo } from '@/constants/routes'
import { ErrorState } from '@/components/ui/ErrorState'
import { credentials, registration } from '@/features/auth/schemas/credentials'
import { clearCheckoutAttempt, finishCheckoutAttempt, getCheckoutAttempt, startCheckoutAttempt } from '@/features/orders/customer/checkoutAttempt'

afterEach(() => {
  cleanup()
  clearCheckoutAttempt()
})

describe('client contract', () => {
  it('round trips PostgreSQL int64 values as JSON numbers', () => {
    const value = int64.parse(readJson('9223372036854775807'))
    expect(writeJson({ priceMinor: value })).toBe('{"priceMinor":9223372036854775807}')
    expect(money(value)).toMatch(/,07 AZN$/)
    expect(int64.safeParse(9223372036854775808n).success).toBe(false)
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

  it('shows a safe server error and retries through the visible control', () => {
    const retry = vi.fn()
    render(<MemoryRouter><ErrorState error={new ApiError(503, {
      title: 'Internal detail hidden', traceId: 'test-trace',
    })} onRetry={retry} /></MemoryRouter>)
    expect(screen.getByRole('alert').textContent).toContain('test-trace')
    expect(screen.queryByText('Internal detail hidden')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Yenidən yoxla' }))
    expect(retry).toHaveBeenCalledOnce()
  })
})
