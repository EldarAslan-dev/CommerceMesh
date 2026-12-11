import { ArrowUpRight, Check, Plus } from 'lucide-react'
import { useReducedMotion } from 'motion/react'
import * as m from 'motion/react-m'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Dialog } from '@/components/ui/Dialog'
import { money } from '@/lib/format'
import { motionTransition, staggerDelay } from '@/lib/motion'
import { maxCartLines, maxLineQuantity, useCart } from '@/stores/cart'
import { ProductImage } from './ProductImage'
import type { Product } from './catalog'

export function ProductCard({ product, index }: { product: Product; index: number }) {
  const { t } = useTranslation('storefront')
  const add = useCart((state) => state.add)
  const selected = useCart((state) => state.lines.find((line) => line.productId === product.id)?.quantity ?? 0)
  const full = useCart((state) => state.lines.length >= maxCartLines)
  const [pulseCount, setPulseCount] = useState(0)
  const [details, setDetails] = useState(false)
  const reducedMotion = useReducedMotion()
  const touch = window.matchMedia('(pointer: coarse)').matches
  const heading = useId()
  const blocked = selected >= maxLineQuantity || (full && selected === 0)
  const price = money(product.priceMinor, product.currency)
  const addLabel = selected
    ? t('catalog.inCartAria', { count: selected, name: product.name })
    : t('catalog.addAria', { name: product.name })
  const addText = selected ? t('catalog.inCart', { count: selected }) : t('catalog.addToCart')
  const limit = selected ? t('catalog.limitQuantity') : t('catalog.limitLines')
  function addProduct() {
    if (add(product.id)) setPulseCount(count => count + 1)
  }

  return (
    <m.article
      className="product-card"
      aria-labelledby={heading}
      data-sku={product.sku}
      initial={reducedMotion || touch ? false : { y: 8 }}
      animate={touch ? undefined : { y: 0 }}
      transition={{ ...motionTransition.base, delay: reducedMotion || touch ? 0 : staggerDelay(index) }}
    >
      <div className="product-card-media">
        <ProductImage productId={product.id} sku={product.sku} />
        <button className="product-detail-trigger" aria-haspopup="dialog" type="button"
          aria-label={t('catalog.detailsAria', { name: product.name })} onClick={event => {
            event.currentTarget.focus({ preventScroll: true })
            setDetails(true)
          }}>
          <ArrowUpRight size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="product-body">
        <span className="product-sku">{product.sku}</span>
        <h3 id={heading}>{product.name}</h3>
        <p>{product.description}</p>
        <div className="product-actions">
          <strong className="product-price">{price}</strong>
          <m.button
            className={`button secondary product-add ${selected ? 'added' : ''}`}
            type="button"
            disabled={blocked}
            data-testid={`add-to-cart-${product.sku}`}
            aria-label={addLabel}
            whileTap={reducedMotion || blocked ? undefined : { scale: 0.96 }}
            transition={motionTransition.fast}
            onClick={addProduct}
          >
            {selected ? <Check size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
            <span>{addText}</span>
          </m.button>
        </div>
        {blocked && (
          <small className="product-limit">
            {limit}
          </small>
        )}
        <span className="sr-only" role="status">
          {pulseCount > 0 ? t('catalog.addedStatus', { name: product.name, count: selected }) : ''}
        </span>
      </div>
      {details && (
        <Dialog title={product.name} onClose={() => setDetails(false)} mobileSheet>
          <div className="product-detail-content">
            <ProductImage productId={product.id} sku={product.sku} expanded />
            <span className="product-sku">{product.sku}</span>
            <p>{product.description}</p>
            <div className="product-detail-action">
              <strong className="product-price">{price}</strong>
              <button className="button primary" type="button" aria-label={addLabel} disabled={blocked}
                onClick={addProduct}>{addText}</button>
            </div>
            {blocked && <small className="product-limit">{limit}</small>}
            <span className="sr-only" role="status">
              {selected > 0 ? t('catalog.addedStatus', { name: product.name, count: selected }) : ''}
            </span>
          </div>
        </Dialog>
      )}
    </m.article>
  )
}
