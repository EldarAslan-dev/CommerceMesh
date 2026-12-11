import { useQueries, useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { read } from '@/lib/api'
import { int64, pageSchema, uuid } from '@/types/api'
import type { CartLine } from '@/stores/cart'

const productSchema = z.object({
  id: uuid,
  sku: z.string(),
  name: z.string(),
  description: z.string(),
  priceMinor: int64,
  currency: z.string(),
})

export type Product = z.infer<typeof productSchema>

export function useProducts(search: string, page: number) {
  return useQuery({
    queryKey: ['catalog', 'products', { search, page }] as const,
    queryFn: ({ signal }) => read('/catalog/products', pageSchema(productSchema), {
      signal, params: { search: search || undefined, page, pageSize: 20 },
    }),
  })
}

export function useCartProducts(lines: CartLine[]) {
  return useQueries({
    queries: lines.map(({ productId }) => ({
      queryKey: ['catalog', 'product', productId] as const,
      queryFn: ({ signal }: { signal: AbortSignal }) => read(`/catalog/products/${productId}`, productSchema, { signal }),
      staleTime: 0,
    })),
  })
}
