import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { read, write } from '@/lib/api'
import { ApiError } from '@/lib/errors'
import { pageSchema } from '@/types/api'
import { eventSchema, retryResult, sagaSchema, type SagaStep } from '../types/operatorOrders'

export function useSagas(page: number, state?: SagaStep) {
  const { session } = useAuth()
  return useQuery({
    queryKey: ['private', session?.user.id, 'sagas', { page, state }],
    queryFn: ({ signal }) => read('/ops/sagas', pageSchema(sagaSchema), { session, signal, params: { page, state } }),
    enabled: Boolean(session),
  })
}

export function useSaga(orderId?: string) {
  const { session } = useAuth()
  return useQuery({
    queryKey: ['private', session?.user.id, 'saga', orderId],
    queryFn: ({ signal }) => read(`/ops/sagas/${orderId}`, sagaSchema, { session, signal }),
    enabled: Boolean(session && orderId),
    refetchInterval: (query) => {
      if (query.state.error instanceof ApiError && [403, 404].includes(query.state.error.status)) return false
      const state = query.state.data?.step
      const retryAt = query.state.error instanceof ApiError ? query.state.error.retryAt : undefined
      if (state === 'Confirmed' || state === 'Failed') return false
      return retryAt ? Math.max(retryAt - Date.now(), 5000) : query.state.error ? 15000 : 5000
    },
  })
}

export function useEvents(page: number, orderId?: string, live = false, version?: bigint) {
  const { session } = useAuth()
  return useQuery({
    queryKey: ['private', session?.user.id, 'ops-events', { page, orderId, version: version?.toString() }],
    queryFn: ({ signal }) => read('/ops/events', pageSchema(eventSchema), { session, signal, params: { page, orderId } }),
    enabled: Boolean(session),
    refetchInterval: live ? (query) => {
      const retryAt = query.state.error instanceof ApiError ? query.state.error.retryAt : undefined
      return retryAt ? Math.max(retryAt - Date.now(), 5000) : query.state.error ? 15000 : 5000
    } : false,
  })
}

export function useRetrySaga(id: string) {
  const { session } = useAuth()
  const client = useQueryClient()
  return useMutation({
    mutationFn: (request: { reason: string; expectedVersion: bigint }) =>
      write('post', `/ops/sagas/${id}/retry`, request, retryResult, { session }),
    retry: false,
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['private', session?.user.id, 'saga', id] }),
        client.invalidateQueries({ queryKey: ['private', session?.user.id, 'sagas'] }),
        client.invalidateQueries({ queryKey: ['private', session?.user.id, 'ops-events'] }),
      ])
    },
  })
}
