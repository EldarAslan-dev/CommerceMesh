import { LogOut, ShoppingBag, UserRound } from 'lucide-react'
import { Suspense } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher'
import { MotionProvider } from '@/components/ui/MotionPrimitives'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { useCart } from '@/stores/cart'
import { Brand } from './Brand'
import { RouteFocus } from './RouteFocus'
import { RouteLoading } from '@/app/router/RouteLoading'

export function PublicLayout() {
  const { t } = useTranslation('common')
  const { session, signOut } = useAuth()
  const navigate = useNavigate()
  const count = useCart(state => state.lines.reduce((total, line) => total + line.quantity, 0))
  return (
    <MotionProvider>
      <div className="public-shell">
        <RouteFocus />
        <a href="#main-content" className="skip-link">{t('nav.skipToMain')}</a>
        <header className="public-header">
          <div className="public-bar">
            <Brand to="/" />
            <nav aria-label={t('nav.storefrontMenu')} className="public-nav">
              <NavLink to="/" end>{t('nav.home')}</NavLink>
              <NavLink to="/catalog">{t('nav.catalog')}</NavLink>
              {session?.user.roles.includes('Customer') && <NavLink to="/orders">{t('nav.orders')}</NavLink>}
              {session?.user.roles.includes('Operator') && <Link to="/ops/sagas">{t('nav.operatorConsole')}</Link>}
            </nav>
            <div className="header-actions">
              <LanguageSwitcher />
              <NavLink className="icon-button cart-nav" aria-label={t('nav.cartWithCount', { count })} to="/cart" data-testid="nav-cart">
                <ShoppingBag size={20} aria-hidden="true" />{count > 0 && <span aria-hidden="true" data-count={count} />}
              </NavLink>
              {session ? (
                <button
                  type="button"
                  className="icon-button"
                  aria-label={t('nav.signOut')}
                  data-testid="nav-signout"
                  onClick={() => {
                    signOut()
                    void navigate('/catalog')
                  }}
                >
                  <LogOut size={20} aria-hidden="true" />
                </button>
              ) : (
                <Link to="/login" className="button secondary login-link" data-testid="nav-login">
                  <UserRound size={16} aria-hidden="true" /><span>{t('nav.signIn')}</span>
                </Link>
              )}
            </div>
          </div>
        </header>
        <main id="main-content" tabIndex={-1} className="public-main">
          <Suspense fallback={<RouteLoading />}><Outlet /></Suspense>
        </main>
        <footer className="public-footer">
          <div className="public-footer-inner">
            <Brand to="/" />
            <span>{t('brand.tagline')}</span>
            <div className="public-footer-links">
              <Link to="/">{t('nav.home')}</Link>
              <Link to="/catalog">{t('nav.catalog')}</Link>
              <Link to="/login">{t('nav.signIn')}</Link>
            </div>
          </div>
        </footer>
      </div>
    </MotionProvider>
  )
}
