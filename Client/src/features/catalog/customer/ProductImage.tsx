import { Package } from 'lucide-react'
import { useState } from 'react'
import { ProductMeshPlate } from '@/components/ui/ProductMeshPlate'

const photosByProductId = new Map([
  ['10000000-0000-0000-0000-000000000001', 'mesh-001-desk-lamp'],
  ['10000000-0000-0000-0000-000000000002', 'mesh-002-paper-notebook'],
  ['10000000-0000-0000-0000-000000000003', 'mesh-003-ceramic-mug'],
  ['10000000-0000-0000-0000-000000000004', 'mesh-004-canvas-tote'],
  ['10000000-0000-0000-0000-000000000005', 'mesh-005-usb-c-cable'],
  ['10000000-0000-0000-0000-000000000006', 'mesh-006-laptop-stand'],
  ['10000000-0000-0000-0000-000000000007', 'mesh-007-felt-desk-mat'],
  ['10000000-0000-0000-0000-000000000008', 'mesh-008-water-bottle'],
])

const gridSizes = [
  '(max-width: 350px) calc(100vw - 30px)',
  '(max-width: 680px) calc((100vw - 44px) / 2)',
  '(max-width: 900px) calc((100vw - 62px) / 2)',
  '(max-width: 920px) calc((100vw - 86px) / 2)',
  '(max-width: 1120px) calc((100vw - 106px) / 3)',
  '(max-width: 1360px) calc((100vw - 126px) / 4)',
  '309px',
].join(', ')

type ProductImageProps = {
  productId: string
  sku?: string
  thumbnail?: boolean
  className?: string
  expanded?: boolean
}

export function ProductImage({ productId, sku, thumbnail = false, className, expanded = false }: ProductImageProps) {
  const [failedPhoto, setFailedPhoto] = useState<string>()
  const photo = photosByProductId.get(productId.toLowerCase())
  const path = `${import.meta.env.BASE_URL}products/${photo}`
  const hasPhoto = photo && photo !== failedPhoto

  return (
    <div className={`product-image ${thumbnail ? 'product-image-thumbnail' : 'product-image-card'} ${className ?? ''}`}>
      {hasPhoto ? (
        <img
          alt=""
          src={`${path}-${thumbnail ? 160 : 640}.webp`}
          srcSet={thumbnail ? undefined : [320, 640, 800, 1280].map(width => `${path}-${width}.webp ${width}w`).join(', ')}
          sizes={thumbnail ? undefined : expanded ? '(max-width: 680px) calc(100vw - 38px), 480px' : gridSizes}
          width={thumbnail ? 160 : 640}
          height={thumbnail ? 120 : 480}
          loading={expanded ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setFailedPhoto(photo)}
        />
      ) : thumbnail || !sku ? (
        <span className="product-image-icon" aria-hidden="true"><Package size={22} /></span>
      ) : (
        <ProductMeshPlate sku={sku} seed={productId} />
      )}
    </div>
  )
}
