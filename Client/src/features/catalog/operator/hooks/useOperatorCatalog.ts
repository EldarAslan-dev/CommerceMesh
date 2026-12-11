import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { read, write } from '@/lib/api'
import { pageSchema } from '@/types/api'
import { operatorProduct, productOption } from '../types/operatorProduct'

export function useOperatorCatalog(page: number, search: string) {
  const { session } = useAuth()
  return useQuery({
    queryKey: ['private', session?.user.id, 'ops-catalog', { page, search }],
    queryFn: ({ signal }) => read('/ops/catalog/products', pageSchema(operatorProduct), {
      session, signal, params: { page, search: search || undefined },
    }),
    enabled: Boolean(session),
  })
}

export function useActiveProductOptions(page: number, search: string, enabled: boolean) {
  return useQuery({
    queryKey: ['active-product-options', { search, page }],
    queryFn: ({ signal }) => read('/catalog/products', pageSchema(productOption), {
      signal, params: { search: search || undefined, page, pageSize: 5 },
    }),
    enabled,
  })
}

interface ProductWrite {
  sku: string
  name: string
  description: string
  priceMinor: bigint
  isActive: boolean
}

export function useSaveProduct() {
  const { session } = useAuth()
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ values, editing }: {
      values: ProductWrite; editing?: { id: string; version: bigint }
    }) => editing
      ? write('put', `/ops/catalog/products/${editing.id}`, { ...values, version: editing.version }, operatorProduct, { session })
      : write('post', '/ops/catalog/products', values, operatorProduct, { session }),
    retry: false,
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['private', session?.user.id, 'ops-catalog'] }),
        client.invalidateQueries({ queryKey: ['active-product-options'] }),
        client.invalidateQueries({ queryKey: ['catalog'] }),
        client.invalidateQueries({ queryKey: ['product'] }),
      ])
    },
  })
}
