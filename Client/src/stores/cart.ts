import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { z } from 'zod'
import { uuid } from '@/types/api'

export const maxCartLines = 20
export const maxLineQuantity = 99

export const cartLineSchema = z.object({
  productId: uuid,
  quantity: z.number().int().min(1).max(maxLineQuantity),
})

export type CartLine = z.infer<typeof cartLineSchema>

const cartLinesSchema = z.array(cartLineSchema).max(maxCartLines).refine(
  (lines) => new Set(lines.map((line) => line.productId)).size === lines.length,
)

type Cart = {
  lines: CartLine[]
  add: (productId: string) => boolean
  setQuantity: (productId: string, quantity: number) => void
  remove: (productId: string) => void
  removePurchased: (purchased: readonly CartLine[]) => void
  replace: (lines: CartLine[]) => void
}

export const useCart = create<Cart>()(persist((set, get) => ({
  lines: [],
  add: (productId) => {
    const lines = get().lines
    const item = lines.find((line) => line.productId === productId)
    if (item) {
      if (item.quantity >= maxLineQuantity) return false
      get().setQuantity(productId, item.quantity + 1)
      return true
    }
    if (lines.length >= maxCartLines) return false
    if (!cartLineSchema.safeParse({ productId, quantity: 1 }).success) return false
    set({ lines: [...lines, { productId, quantity: 1 }] })
    return true
  },
  setQuantity: (productId, quantity) => {
    if (!cartLineSchema.safeParse({ productId, quantity }).success) return
    set(({ lines }) => ({ lines: lines.map((line) => line.productId === productId ? { productId, quantity } : line) }))
  },
  remove: (productId) => set(({ lines }) => ({ lines: lines.filter((line) => line.productId !== productId) })),
  removePurchased: (purchased) => {
    const quantities = new Map(purchased.map((line) => [line.productId, line.quantity]))
    set(({ lines }) => ({
      lines: lines.map((line) => ({ ...line, quantity: line.quantity - (quantities.get(line.productId) ?? 0) }))
        .filter((line) => line.quantity > 0),
    }))
  },
  replace: (lines) => {
    const result = cartLinesSchema.safeParse(lines)
    if (result.success) set({ lines: result.data })
  },
}), {
  name: 'commercemesh-cart',
  partialize: ({ lines }) => ({ lines }),
  merge: (stored, current) => {
    const parsed = z.object({ lines: cartLinesSchema }).safeParse(stored)
    return parsed.success ? { ...current, lines: parsed.data.lines } : current
  },
}))
