import { useQueries, useQuery } from '@tanstack/react-query'
import { read, type SchemaParser } from '@/lib/api'
import type { CartLine } from '@/stores/cart'

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const minInt64 = -9223372036854775808n
const maxInt64 = 9223372036854775807n

function toInt64(value: unknown): bigint | null {
  if (typeof value === 'bigint' && value >= minInt64 && value <= maxInt64) return value
  if (typeof value === 'number' && Number.isSafeInteger(value)) return BigInt(value)
  return null
}

export interface Product {
  id: string
  sku: string
  name: string
  description: string
  priceMinor: bigint
  currency: string
}

interface ProductPage {
  items: Product[]
  page: number
  pageSize: number
  totalCount: bigint
}

function parseProduct(raw: unknown): Product | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const priceMinor = toInt64(r.priceMinor)
  if (
    typeof r.id !== 'string' || !uuidPattern.test(r.id) ||
    typeof r.sku !== 'string' ||
    typeof r.name !== 'string' ||
    typeof r.description !== 'string' ||
    priceMinor === null ||
    typeof r.currency !== 'string'
  ) return null
  return { id: r.id, sku: r.sku, name: r.name, description: r.description, priceMinor, currency: r.currency }
}

const productParser: SchemaParser<Product> = {
  safeParse(raw) {
    const data = parseProduct(raw)
    return data ? { success: true, data } : { success: false }
  },
}

const productPageParser: SchemaParser<ProductPage> = {
  safeParse(raw) {
    if (!raw || typeof raw !== 'object') return { success: false }
    const r = raw as Record<string, unknown>
    const totalCount = toInt64(r.totalCount)
    if (!Array.isArray(r.items) || totalCount === null) return { success: false }
    const page = Number(r.page)
    const pageSize = Number(r.pageSize)
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1) return { success: false }
    const items: Product[] = []
    for (const entry of r.items) {
      const parsed = parseProduct(entry)
      if (!parsed) return { success: false }
      items.push(parsed)
    }
    return { success: true, data: { items, page, pageSize, totalCount } }
  },
}

export function useProducts(search: string, page: number) {
  return useQuery({
    queryKey: ['catalog', 'products', { search, page }] as const,
    queryFn: ({ signal }) => read('/catalog/products', productPageParser, {
      signal, params: { search: search || undefined, page, pageSize: 20 },
    }),
  })
}

export function useCartProducts(lines: CartLine[]) {
  return useQueries({
    queries: lines.map(({ productId }) => ({
      queryKey: ['catalog', 'product', productId] as const,
      queryFn: ({ signal }: { signal: AbortSignal }) => read(`/catalog/products/${productId}`, productParser, { signal }),
      staleTime: 0,
    })),
  })
}
