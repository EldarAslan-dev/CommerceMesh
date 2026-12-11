import { Check, Plus } from 'lucide-react'
import { useReducedMotion } from 'motion/react'
import * as m from 'motion/react-m'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ProductMeshPlate } from '@/components/ui/ProductMeshPlate'
import { money } from '@/lib/format'
import { motionTransition, staggerDelay } from '@/lib/motion'
import { maxCartLines, maxLineQuantity, useCart } from '@/stores/cart'
import type { Product } from './catalog'

export function ProductCard({ product, index }: { product: Product; index: number }) {
  const { t } = useTranslation('storefront')
  const add = useCart((state) => state.add)
  const selected = useCart((state) => state.lines.find((line) => line.productId === product.id)?.quantity ?? 0)
  const full = useCart((state) => state.lines.length >= maxCartLines)
  const [pulseCount, setPulseCount] = useState(0)
  const reducedMotion = useReducedMotion()
  const heading = useId()
  const blocked = selected >= maxLineQuantity || (full && selected === 0)

  return (
    <m.article
      className="product-card"
      aria-labelledby={heading}
      data-sku={product.sku}
      initial={reducedMotion ? false : { y: 8 }}
      animate={{ y: 0 }}
      transition={{ ...motionTransition.base, delay: reducedMotion ? 0 : staggerDelay(index) }}
    >
      <ProductMeshPlate sku={product.sku} seed={product.id} />
      <div className="product-body">
        <span className="product-sku">{product.sku}</span>
        <h3 id={heading}>{product.name}</h3>
        <p>{product.description}</p>
        <div className="product-actions">
          <strong className="product-price">{money(product.priceMinor, product.currency)}</strong>
          <m.button
            className={`button secondary product-add ${selected ? 'added' : ''}`}
            type="button"
            disabled={blocked}
            data-testid={`add-to-cart-${product.sku}`}
            aria-label={selected
              ? t('catalog.inCartAria', { count: selected, name: product.name })
              : t('catalog.addAria', { name: product.name })}
            whileTap={reducedMotion || blocked ? undefined : { scale: 0.96 }}
            transition={motionTransition.fast}
            onClick={() => {
              if (add(product.id)) setPulseCount((c) => c + 1)
            }}
          >
            {selected ? <Check size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
            <span>{selected ? t('catalog.inCart', { count: selected }) : t('catalog.addToCart')}</span>
          </m.button>
        </div>
        {blocked && (
          <small className="product-limit">
            {selected ? t('catalog.limitQuantity') : t('catalog.limitLines')}
          </small>
        )}
        <span className="sr-only" role="status">
          {pulseCount > 0 ? t('catalog.addedStatus', { name: product.name, count: selected }) : ''}
        </span>
      </div>
    </m.article>
  )
}
