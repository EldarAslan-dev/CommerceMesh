import { useEffect, useState } from 'react'
import { ApiError } from '@/lib/errors'

export function useRetryWindow(error: unknown) {
  const retryAt = error instanceof ApiError ? error.retryAt : undefined
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!retryAt) return
    const timer = window.setTimeout(() => setNow(Date.now()), Math.max(0, retryAt - Date.now()))
    return () => window.clearTimeout(timer)
  }, [retryAt])
  return Boolean(retryAt && now < retryAt)
}
