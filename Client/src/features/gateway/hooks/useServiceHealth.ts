import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { read } from '@/lib/api'
import { ApiError } from '@/lib/errors'
import { serviceHealthSchema } from '../types/serviceHealth'

export function useServiceHealth() {
  const { session } = useAuth()
  return useQuery({
    queryKey: ['private', session?.user.id, 'service-health'],
    queryFn: ({ signal }) => read('/ops/services', serviceHealthSchema.array(), { session, signal }),
    enabled: Boolean(session),
    refetchInterval: (query) => {
      const error = query.state.error
      if (error instanceof ApiError && error.status === 403) return false
      const retryAt = error instanceof ApiError ? error.retryAt : undefined
      return retryAt ? Math.max(retryAt - Date.now(), 10000) : error ? 20000 : 10000
    },
    refetchOnWindowFocus: 'always',
    refetchOnReconnect: 'always',
  })
}
