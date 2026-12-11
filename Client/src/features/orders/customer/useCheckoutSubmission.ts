import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { ApiError } from '@/lib/errors'
import { useCart } from '@/stores/cart'
import { finishCheckoutAttempt, getCheckoutAttempt, startCheckoutAttempt } from './checkoutAttempt'
import { checkoutSchema, type CheckoutBody } from './checkoutSchema'
import { acceptOrder } from './orders'

export function useCheckoutSubmission() {
  const { session } = useAuth()
  const removePurchased = useCart((state) => state.removePurchased)
  const ownerId = session?.user.id
  const [storedAttempt, setAttempt] = useState(() => ownerId ? getCheckoutAttempt(ownerId) : undefined)
  const [pending, setPending] = useState(false)
  const [issue, setIssue] = useState<unknown>()
  const [elapsedRetryDeadline, setElapsedRetryDeadline] = useState<number>()
  const submissionLock = useRef(false)
  const mounted = useRef(false)
  const navigate = useNavigate()
  const client = useQueryClient()
  const retryDeadline = issue instanceof ApiError ? issue.retryAt : undefined
  const coolingDown = retryDeadline !== undefined && elapsedRetryDeadline !== retryDeadline

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  useEffect(() => {
    if (retryDeadline === undefined) return
    const timer = window.setTimeout(() => setElapsedRetryDeadline(retryDeadline), Math.max(0, retryDeadline - Date.now()))
    return () => window.clearTimeout(timer)
  }, [retryDeadline])

  async function submit(body: CheckoutBody) {
    if (!session || submissionLock.current || coolingDown) return
    submissionLock.current = true
    const result = checkoutSchema.safeParse(body)
    if (!result.success) {
      setIssue(new ApiError(400))
      submissionLock.current = false
      return
    }
    const current = startCheckoutAttempt(session.user.id, result.data)
    setAttempt(current)
    setPending(true)
    setIssue(undefined)
    try {
      const accepted = await acceptOrder(session, current.body, current.key)
      if (finishCheckoutAttempt(session.user.id, current.key)) removePurchased(current.body.lines)
      if (session.signal.aborted) return
      void client.invalidateQueries({ queryKey: ['private', session.user.id, 'orders'] })
      if (mounted.current) void navigate(`/orders/${accepted.id}`, { replace: true })
    } catch (error) {
      if (error instanceof ApiError && [400, 422].includes(error.status)) {
        finishCheckoutAttempt(session.user.id, current.key)
        if (mounted.current) setAttempt(undefined)
      }
      if (mounted.current && !session.signal.aborted) setIssue(error)
    } finally {
      submissionLock.current = false
      if (mounted.current) setPending(false)
    }
  }

  const attempt = storedAttempt?.ownerId === ownerId ? storedAttempt : undefined
  return { attempt, submit, pending, issue, coolingDown }
}
