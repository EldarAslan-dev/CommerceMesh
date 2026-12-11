import { Minus, Plus, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { money } from '@/lib/format'
import { maxLineQuantity, useCart, type CartLine } from '@/stores/cart'
import { ProductImage } from './ProductImage'
import type { Product } from './catalog'

export function CartItem({ line, product, unavailable, editable }: {
  line: CartLine
  product?: Product
  unavailable: boolean
  editable: boolean
}) {
  const { t } = useTranslation('storefront')
  const setQuantity = useCart((state) => state.setQuantity)
  const remove = useCart((state) => state.remove)
  const label = product?.name ?? line.productId

  return (
    <li className="cart-item">
      <ProductImage productId={line.productId} thumbnail className="cart-item-image" />
      <div className="cart-item-info">
        {product?.sku && <small>{product.sku}</small>}
        <strong>{product?.name ?? t('cart.fallbackProduct')}</strong>
        {unavailable ? (
          <span className="customer-field-error">{t('cart.unavailable')}</span>
        ) : product && (
          <span>{t('cart.unitPrice', { price: money(product.priceMinor, product.currency) })}</span>
        )}
        {!product && <small className="customer-identifier">{line.productId}</small>}
      </div>
      {editable ? (
        <div className="cart-item-controls">
          <div className="quantity-control" role="group" aria-label={t('cart.quantityGroupAria', { label })}>
            <button
              type="button"
              aria-label={t('cart.decreaseAria', { label })}
              disabled={line.quantity <= 1 || unavailable}
              onClick={() => setQuantity(line.productId, line.quantity - 1)}
            >
              <Minus size={15} aria-hidden="true" />
            </button>
            <output aria-live="polite">{line.quantity}</output>
            <button
              type="button"
              aria-label={t('cart.increaseAria', { label })}
              disabled={line.quantity >= maxLineQuantity || unavailable}
              onClick={() => setQuantity(line.productId, line.quantity + 1)}
            >
              <Plus size={15} aria-hidden="true" />
            </button>
          </div>
          <button
            className="cart-remove"
            type="button"
            aria-label={t('cart.removeAria', { label })}
            onClick={() => remove(line.productId)}
          >
            <Trash2 size={17} aria-hidden="true" />
          </button>
        </div>
      ) : (
        <span className="cart-item-count">{t('cart.quantityCount', { count: line.quantity })}</span>
      )}
      {product && !unavailable && (
        <strong className="cart-item-total">{money(product.priceMinor * BigInt(line.quantity), product.currency)}</strong>
      )}
    </li>
  )
}
