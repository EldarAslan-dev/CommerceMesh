import { write } from '@/lib/api'
import { authSchema } from '@/types/auth'

export function authenticate(mode: 'login' | 'register', values: { email: string; password: string; fullName: string },
  signal: AbortSignal) {
  const { email, password, fullName } = values
  return write('post', `/auth/${mode}`, mode === 'login' ? { email, password } : { email, password, fullName },
    authSchema, { signal })
}
