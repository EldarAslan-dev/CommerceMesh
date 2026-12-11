import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const maxCartLines = 20
export const maxLineQuantity = 99
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface CartLine {
  productId: string
  quantity: number
}

function isValidLine(line: unknown): line is CartLine {
  if (!line || typeof line !== 'object') return false
  const { productId, quantity } = line as Record<string, unknown>
  return (
    typeof productId === 'string' &&
    uuidPattern.test(productId) &&
    typeof quantity === 'number' &&
    Number.isInteger(quantity) &&
    quantity >= 1 &&
    quantity <= maxLineQuantity
  )
}

function parseLines(raw: unknown): CartLine[] | null {
  if (!Array.isArray(raw) || raw.length > maxCartLines) return null
  const seen = new Set<string>()
  const out: CartLine[] = []
  for (const item of raw) {
    if (!isValidLine(item) || seen.has(item.productId)) return null
    seen.add(item.productId)
    out.push({ productId: item.productId, quantity: item.quantity })
  }
  return out
}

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
    if (!isValidLine({ productId, quantity: 1 })) return false
    set({ lines: [...lines, { productId, quantity: 1 }] })
    return true
  },
  setQuantity: (productId, quantity) => {
    if (!isValidLine({ productId, quantity })) return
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
    const parsed = parseLines(lines)
    if (parsed) set({ lines: parsed })
  },
}), {
  name: 'commercemesh-cart',
  partialize: ({ lines }) => ({ lines }),
  merge: (stored, current) => {
    const lines = stored && typeof stored === 'object' ? parseLines((stored as Record<string, unknown>).lines) : null
    return lines ? { ...current, lines } : current
  },
}))
