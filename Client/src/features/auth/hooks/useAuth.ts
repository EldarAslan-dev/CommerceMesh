import { createContext, useContext } from 'react'
import type { AuthResponse, Session } from '@/types/auth'

export const AuthContext = createContext<{
  session: Session | null
  signIn: (auth: AuthResponse) => void
  signOut: () => void
} | null>(null)

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('AuthProvider is required')
  return value
}
