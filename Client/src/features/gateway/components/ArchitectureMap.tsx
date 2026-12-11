import { ArrowDown, ArrowRight, ArrowLeftRight, Boxes, CircleDollarSign, Layers3, Network, Package, ReceiptText } from 'lucide-react'
import { useTranslation } from 'react-i18next'

export function ArchitectureMap() {
  const { t } = useTranslation('operator')
  return (
    <figure className="ops-architecture" aria-label={t('architecture.ariaLabel')}>
      <figcaption className="ops-architecture-caption">
        <Network size={16} aria-hidden="true" /> {t('architecture.caption')}
      </figcaption>
      <div className="ops-map-spine">
        <div className="ops-map-node"><Layers3 size={16} aria-hidden="true" /><strong>Gateway</strong></div>
        <ArrowRight className="ops-map-arrow" size={17} aria-hidden="true" />
        <div className="ops-map-node ops-map-order"><ReceiptText size={16} aria-hidden="true" /><strong>Orders</strong></div>
      </div>
      <ArrowDown className="ops-map-stem" size={16} aria-hidden="true" />
      <div className="ops-map-branches">
        <div className="ops-map-node"><Package size={17} aria-hidden="true" /><strong>Catalog</strong><small>HTTP</small></div>
        <div className="ops-map-node"><Boxes size={17} aria-hidden="true" /><strong>Inventory</strong><small>RabbitMQ</small></div>
        <div className="ops-map-node"><CircleDollarSign size={17} aria-hidden="true" /><strong>Payment<wbr />Sandbox</strong><small>RabbitMQ</small></div>
      </div>
      <p><ArrowLeftRight size={13} aria-hidden="true" /> {t('architecture.footer')}</p>
    </figure>
  )
}
