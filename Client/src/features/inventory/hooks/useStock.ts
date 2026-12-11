import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { read, write } from '@/lib/api'
import { pageSchema } from '@/types/api'
import { stockSchema } from '../types/stock'

export function useStock(page: number) {
  const { session } = useAuth()
  return useQuery({
    queryKey: ['private', session?.user.id, 'stock', page],
    queryFn: ({ signal }) => read('/ops/inventory', pageSchema(stockSchema), { session, signal, params: { page } }),
    enabled: Boolean(session),
  })
}

export function useAdjustStock() {
  const { session } = useAuth()
  const client = useQueryClient()
  return useMutation({
    mutationFn: (request: { productId: string; delta: number; reason: string; expectedVersion: bigint }) =>
      write('post', '/ops/inventory/adjust', request, stockSchema, { session }),
    retry: false,
    onSuccess: () => client.invalidateQueries({ queryKey: ['private', session?.user.id, 'stock'] }),
  })
}
