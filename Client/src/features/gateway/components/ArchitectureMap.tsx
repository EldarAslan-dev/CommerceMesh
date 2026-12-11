import { ArrowDown, ArrowRight, ArrowLeftRight, Boxes, CircleDollarSign, Layers3, Network, Package, ReceiptText } from 'lucide-react'

export function ArchitectureMap() {
  return <figure className="ops-architecture" aria-label="CommerceMesh sisteminin arxitekturası">
    <figcaption className="ops-architecture-caption">
      <Network size={17} aria-hidden="true" /> Sistem xəritəsi
    </figcaption>
    <div className="ops-map-spine">
      <div className="ops-map-node"><Layers3 size={17} aria-hidden="true" /><strong>Gateway</strong></div>
      <ArrowRight className="ops-map-arrow" size={18} aria-hidden="true" />
      <div className="ops-map-node ops-map-order"><ReceiptText size={17} aria-hidden="true" /><strong>Orders</strong></div>
    </div>
    <ArrowDown className="ops-map-stem" size={17} aria-hidden="true" />
    <div className="ops-map-branches">
      <div className="ops-map-node"><Package size={18} aria-hidden="true" /><strong>Catalog</strong><small>HTTP</small></div>
      <div className="ops-map-node"><Boxes size={18} aria-hidden="true" /><strong>Inventory</strong><small>RabbitMQ</small></div>
      <div className="ops-map-node"><CircleDollarSign size={18} aria-hidden="true" /><strong>Payment<wbr />Sandbox</strong><small>RabbitMQ</small></div>
    </div>
    <p><ArrowLeftRight size={13} aria-hidden="true" /> Sifariş axınının xidmətlərarası əlaqələri</p>
  </figure>
}
