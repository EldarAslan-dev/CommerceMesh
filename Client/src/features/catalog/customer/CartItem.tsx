import { Minus, Package, Plus, Trash2 } from 'lucide-react'
import { money } from '@/lib/format'
import { maxLineQuantity, useCart, type CartLine } from '@/stores/cart'
import type { Product } from './catalog'

export function CartItem({ line, product, unavailable, editable }: {
  line: CartLine
  product?: Product
  unavailable: boolean
  editable: boolean
}) {
  const setQuantity = useCart((state) => state.setQuantity)
  const remove = useCart((state) => state.remove)
  const label = product?.name ?? line.productId

  return (
    <li className="cart-item">
      <span className="cart-item-icon"><Package size={25} aria-hidden="true" /></span>
      <div className="cart-item-info">
        {product?.sku && <small>{product.sku}</small>}
        <strong>{product?.name ?? 'Məhsul'}</strong>
        {unavailable ? <span className="customer-field-error">Kataloqda mövcud deyil</span> :
          product && <span>{money(product.priceMinor, product.currency)} / ədəd</span>}
        {!product && <small className="customer-identifier">{line.productId}</small>}
      </div>
      {editable ? (
        <div className="cart-item-controls">
          <div className="quantity-control" role="group" aria-label={`${label} sayı`}>
            <button type="button" aria-label={`${label} sayını azalt`} disabled={line.quantity <= 1 || unavailable}
              onClick={() => setQuantity(line.productId, line.quantity - 1)}><Minus size={15} aria-hidden="true" /></button>
            <output aria-live="polite">{line.quantity}</output>
            <button type="button" aria-label={`${label} sayını artır`} disabled={line.quantity >= maxLineQuantity || unavailable}
              onClick={() => setQuantity(line.productId, line.quantity + 1)}><Plus size={15} aria-hidden="true" /></button>
          </div>
          <button className="cart-remove" type="button" aria-label={`${label} səbətdən çıxar`}
            onClick={() => remove(line.productId)}><Trash2 size={17} aria-hidden="true" /></button>
        </div>
      ) : <span className="cart-item-count">{line.quantity} ədəd</span>}
      {product && !unavailable && <strong className="cart-item-total">{money(product.priceMinor * BigInt(line.quantity), product.currency)}</strong>}
    </li>
  )
}
