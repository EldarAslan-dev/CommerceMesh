import { ArrowDown, Boxes, Layers3, Workflow } from 'lucide-react'

export function StorefrontHero() {
  return (
    <section className="storefront-hero" aria-labelledby="storefront-title">
      <div className="storefront-hero-copy">
        <span className="storefront-kicker"><Boxes size={17} aria-hidden="true" /> CommerceMesh</span>
        <h1 id="storefront-title">Məhsulu seçin.<br /><em>Sifarişi izləyin.</em></h1>
        <p>Kataloqdan səbətə, ödənişdən anbar təsdiqinədək sifarişinizin hər mərhələsini izləyin.</p>
        <a href="#products" className="button primary">Kataloqa bax <ArrowDown size={17} aria-hidden="true" /></a>
      </div>
      <div className="storefront-graphic" aria-hidden="true">
        <div className="graphic-orbit" />
        <div className="graphic-stamp graphic-stamp-back"><Layers3 strokeWidth={1.25} /></div>
        <div className="graphic-stamp graphic-stamp-middle"><Workflow strokeWidth={1.25} /></div>
        <div className="graphic-stamp graphic-stamp-front"><Boxes strokeWidth={1.1} /></div>
      </div>
    </section>
  )
}
