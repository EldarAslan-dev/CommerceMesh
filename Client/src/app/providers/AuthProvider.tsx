import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { AuthContext } from '@/features/auth/hooks/useAuth'
import { onSessionRejected } from '@/lib/sessionRejection'
import { queryClient } from '@/lib/queryClient'
import type { AuthResponse, Session } from '@/types/auth'
import { clearCheckoutAttempt } from '@/features/orders/customer/checkoutAttempt'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const controller = useRef<AbortController | null>(null)

  const endSession = useCallback(() => {
    controller.current?.abort()
    controller.current = null
    void queryClient.cancelQueries({ queryKey: ['private'] })
    queryClient.removeQueries({ queryKey: ['private'] })
    queryClient.getMutationCache().clear()
    setSession(null)
  }, [])

  const signOut = () => {
    clearCheckoutAttempt()
    endSession()
  }

  const signIn = (auth: AuthResponse) => {
    clearCheckoutAttempt(auth.user.id)
    endSession()
    const next = new AbortController()
    controller.current = next
    setSession({ ...auth, signal: next.signal })
  }

  useEffect(() => onSessionRejected(signal => {
    if (controller.current?.signal === signal) endSession()
  }), [endSession])

  useEffect(() => {
    if (!session) return
    const expire = () => {
      if (controller.current?.signal === session.signal && Date.parse(session.expiresAt) <= Date.now()) endSession()
    }
    const timer = window.setTimeout(expire, Math.max(0, Date.parse(session.expiresAt) - Date.now()))
    window.addEventListener('focus', expire)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', expire)
    }
  }, [session, endSession])

  return <AuthContext.Provider value={{ session, signIn, signOut }}>{children}</AuthContext.Provider>
}
