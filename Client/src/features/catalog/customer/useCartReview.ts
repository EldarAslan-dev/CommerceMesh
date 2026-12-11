import { ApiError } from '@/lib/errors'
import type { CartLine } from '@/stores/cart'
import { useCartProducts } from './catalog'

export function useCartReview(lines: CartLine[]) {
  const queries = useCartProducts(lines)
  const items = lines.map((line, index) => {
    const query = queries[index]
    const unavailable = query?.error instanceof ApiError && query.error.status === 404
    return { line, product: query?.data, error: unavailable ? undefined : query?.error, unavailable }
  })
  const loading = queries.some((query) => query.isPending)
  const firstError = items.find((item) => item.error)?.error
  const ready = lines.length > 0 && !loading && items.every((item) => item.product && !item.error && !item.unavailable)
  const preview = ready ? items.reduce((subtotal, { line, product }) => subtotal + (product?.priceMinor ?? 0n) * BigInt(line.quantity), 0n) : undefined
  const count = lines.reduce((total, line) => total + line.quantity, 0)
  const refresh = () => void Promise.all(queries.map((query) => query.refetch()))
  return { items, loading, firstError, ready, preview, count, refresh }
}
