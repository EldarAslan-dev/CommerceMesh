import { ArrowRight, Boxes, CheckCircle2, CreditCard, GitBranch, Layers3, Lock, Network, ShieldCheck } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { ErrorState } from '@/components/ui/ErrorState'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { useProducts } from '@/features/catalog/customer/catalog'
import { ProductCard } from '@/features/catalog/customer/ProductCard'
import { numeric } from '@/lib/format'
import { prefersReducedMotion } from '@/lib/motion'
import '@/features/catalog/customer/customer.css'

declare global {
  interface Window {
    __commercemeshScrollTriggerCount?: () => number
  }
}

export function HomePage() {
  const { t } = useTranslation('storefront')
  const { session } = useAuth()
  const featured = useProducts('', 1)
  const storyRef = useRef<HTMLElement>(null)
  const isOperator = session?.user.roles.includes('Operator')

  // Dynamically load GSAP + ScrollTrigger ONLY when below-the-fold storytelling approaches viewport and motion is enabled.
  useEffect(() => {
    const container = storyRef.current
    if (!container || prefersReducedMotion()) {
      window.__commercemeshScrollTriggerCount = () => 0
      return
    }

    if (window.matchMedia('(max-width: 680px), (pointer: coarse)').matches) {
      window.__commercemeshScrollTriggerCount = () => 0
      const observer = new IntersectionObserver(entries => {
        for (const { target, isIntersecting } of entries) {
          if (!isIntersecting || target.getBoundingClientRect().top < 0) continue
          target.classList.add('story-stage-enter')
          observer.unobserve(target)
        }
      }, { threshold: 0.3 })
      container.querySelectorAll('.story-stage').forEach(card => observer.observe(card))
      return () => observer.disconnect()
    }

    let cancelled = false
    let started = false
    let cleanup: (() => void) | undefined

    const initGsap = async () => {
      if (started || cancelled) return
      started = true
      const [{ default: gsap }, { ScrollTrigger }] = await Promise.all([
        import('gsap'),
        import('gsap/ScrollTrigger'),
      ])
      if (cancelled || !storyRef.current) return
      gsap.registerPlugin(ScrollTrigger)
      window.__commercemeshScrollTriggerCount = () => ScrollTrigger.getAll().length

      const ctx = gsap.context(() => {
        const cards = gsap.utils.toArray<HTMLElement>('.story-stage')
        cards.forEach((card, index) => {
          gsap.fromTo(
            card,
            { opacity: 0.72, y: 18 },
            {
              opacity: 1,
              y: 0,
              duration: 0.36,
              delay: index * 0.04,
              ease: 'power2.out',
              scrollTrigger: {
                trigger: card,
                start: 'top 88%',
                once: true,
              },
            },
          )
        })

        const rail = storyRef.current?.querySelector('.story-rail-fill')
        if (rail) {
          gsap.fromTo(
            rail,
            { scaleX: 0.15 },
            {
              scaleX: 1,
              ease: 'none',
              scrollTrigger: {
                trigger: storyRef.current,
                start: 'top 80%',
                end: 'bottom 65%',
                scrub: true,
              },
            },
          )
        }
      }, storyRef)

      cleanup = () => {
        ctx.revert()
      }
      if (cancelled) cleanup()
    }

    const triggerLoad = () => {
      if (window.scrollY <= 8) return
      window.removeEventListener('scroll', triggerLoad)
      void initGsap()
    }

    if (window.scrollY > 8) {
      void initGsap()
    } else {
      window.addEventListener('scroll', triggerLoad, { passive: true })
    }

    return () => {
      cancelled = true
      window.removeEventListener('scroll', triggerLoad)
      cleanup?.()
    }
  }, [])

  const stages = [
    { key: 'accept', icon: ShieldCheck, label: t('home.stages.acceptLabel'), title: t('home.stages.acceptTitle'), body: t('home.stages.acceptBody') },
    { key: 'reserve', icon: Lock, label: t('home.stages.reserveLabel'), title: t('home.stages.reserveTitle'), body: t('home.stages.reserveBody') },
    { key: 'charge', icon: CreditCard, label: t('home.stages.chargeLabel'), title: t('home.stages.chargeTitle'), body: t('home.stages.chargeBody') },
    { key: 'commit', icon: CheckCircle2, label: t('home.stages.commitLabel'), title: t('home.stages.commitTitle'), body: t('home.stages.commitBody') },
  ] as const

  const previewItems = featured.data?.items.slice(0, 4) ?? []

  return (
    <div className="customer-page home-page">
      <section className="home-hero" aria-labelledby="home-hero-title">
        <div className="home-hero-copy">
          <span className="home-kicker"><Network size={15} aria-hidden="true" /> {t('home.kicker')}</span>
          <h1 id="home-hero-title">
            {t('home.titleLead')} <em>{t('home.titleAccent')}</em>
          </h1>
          <p className="home-hero-subtitle">{t('home.subtitle')}</p>
          <div className="home-hero-actions">
            <Link to="/catalog" className="button home-cta-primary" data-testid="home-cta-catalog">
              {t('home.ctaCatalog')} <ArrowRight size={17} aria-hidden="true" />
            </Link>
            {isOperator ? (
              <Link to="/ops/sagas" className="button home-cta-secondary">
                {t('home.ctaOperator')}
              </Link>
            ) : !session ? (
              <Link to="/register" className="button home-cta-secondary">
                {t('home.ctaRegister')}
              </Link>
            ) : (
              <Link to="/orders" className="button home-cta-secondary">
                {t('orders.title')}
              </Link>
            )}
          </div>
        </div>

        <figure className="home-mesh-diagram" aria-label={t('home.meshNodesTitle')}>
          <figcaption className="home-mesh-head">
            <span className="home-mesh-dot" aria-hidden="true" />
            <span>{t('home.meshBadge')}</span>
          </figcaption>
          <div className="home-mesh-spine">
            <div className="home-mesh-node">
              <Layers3 size={16} aria-hidden="true" />
              <strong>{t('home.meshGateway')}</strong>
            </div>
            <ArrowRight size={16} className="home-mesh-arrow" aria-hidden="true" />
            <div className="home-mesh-node home-mesh-node-hub">
              <GitBranch size={16} aria-hidden="true" />
              <strong>{t('home.meshOrders')}</strong>
            </div>
          </div>
          <div className="home-mesh-branches">
            <div className="home-mesh-node">
              <Boxes size={16} aria-hidden="true" />
              <span>{t('home.meshCatalog')}</span>
            </div>
            <div className="home-mesh-node">
              <Lock size={16} aria-hidden="true" />
              <span>{t('home.meshInventory')}</span>
            </div>
            <div className="home-mesh-node">
              <CreditCard size={16} aria-hidden="true" />
              <span>{t('home.meshPayment')}</span>
            </div>
          </div>
        </figure>
      </section>

      <section ref={storyRef} className="home-story" aria-labelledby="home-story-title" data-testid="home-story">
        <div className="home-section-head">
          <div>
            <p className="eyebrow">{t('home.storyKicker')}</p>
            <h2 id="home-story-title">{t('home.storyTitle')}</h2>
            <p className="muted">{t('home.storySubtitle')}</p>
          </div>
        </div>
        <div className="story-rail" aria-hidden="true">
          <div className="story-rail-fill" />
        </div>
        <ol className="story-grid">
          {stages.map(({ key, icon: Icon, label, title, body }) => (
            <li key={key} className="story-stage">
              <div className="story-stage-head">
                <span className="story-stage-icon"><Icon size={19} aria-hidden="true" /></span>
                <span className="story-stage-code">{label}</span>
              </div>
              <h3>{title}</h3>
              <p>{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="home-discovery" aria-labelledby="home-discovery-title">
        <div className="home-section-head">
          <div>
            <p className="eyebrow">{t('home.discoveryKicker')}</p>
            <h2 id="home-discovery-title">{t('home.discoveryTitle')}</h2>
            <p className="muted">
              {featured.data
                ? t('home.discoveryCount', { count: numeric(featured.data.totalCount) })
                : t('home.discoverySubtitle')}
            </p>
          </div>
          <Link to="/catalog" className="button secondary">
            {t('home.viewAllCatalog')} <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>

        {featured.isError && <ErrorState error={featured.error} onRetry={() => void featured.refetch()} />}
        {featured.isPending && (
          <div className="product-grid" aria-hidden="true">
            {Array.from({ length: 4 }, (_, i) => <div key={i} className="product-card-skeleton" />)}
          </div>
        )}
        {!!previewItems.length && (
          <div className="product-grid">
            {previewItems.map((product, index) => (
              <ProductCard key={product.id} product={product} index={index} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
