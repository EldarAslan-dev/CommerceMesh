import { Check, Package, Plus } from 'lucide-react'
import { useReducedMotion } from 'motion/react'
import * as m from 'motion/react-m'
import { useId, useState } from 'react'
import { money } from '@/lib/format'
import { maxCartLines, maxLineQuantity, useCart } from '@/stores/cart'
import type { Product } from './catalog'

export function ProductCard({ product, index }: { product: Product; index: number }) {
  const add = useCart((state) => state.add)
  const selected = useCart((state) => state.lines.find((line) => line.productId === product.id)?.quantity ?? 0)
  const full = useCart((state) => state.lines.length >= maxCartLines)
  const [message, setMessage] = useState('')
  const reducedMotion = useReducedMotion()
  const heading = useId()
  const blocked = selected >= maxLineQuantity || (full && selected === 0)

  return (
    <m.article className="product-card" aria-labelledby={heading}
      initial={reducedMotion ? false : { y: 6 }} animate={{ y: 0 }} transition={{ duration: 0.18 }}>
      <div className="product-plate" data-pattern={index % 3} aria-hidden="true">
        <Package size={32} strokeWidth={1.2} />
        <div className="plate-outline" />
      </div>
      <div className="product-body">
        <span className="product-sku">{product.sku}</span>
        <h3 id={heading}>{product.name}</h3>
        <p>{product.description}</p>
        <div className="product-actions">
          <strong className="product-price">{money(product.priceMinor, product.currency)}</strong>
          <button className="button secondary product-add" type="button" disabled={blocked}
            aria-label={`${product.name} səbətə əlavə et`} onClick={() => {
              if (add(product.id)) setMessage(`${product.name} səbətə əlavə edildi.`)
            }}>
            {selected ? <Check size={17} aria-hidden="true" /> : <Plus size={17} aria-hidden="true" />}
            {selected ? `Səbətdə ${selected}` : 'Əlavə et'}
          </button>
        </div>
        {blocked && <small className="product-limit">{selected ? 'Bu məhsul üzrə say həddinə çatılıb.' : 'Səbətdə 20 məhsul növü var.'}</small>}
        <span className="sr-only" role="status">{message ? `${message} Səbətdə ${selected} ədəd.` : ''}</span>
      </div>
    </m.article>
  )
}
