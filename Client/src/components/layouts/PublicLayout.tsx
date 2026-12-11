import { LogOut, Menu, ShoppingBag, UserRound } from 'lucide-react'
import { Suspense, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher'
import { Dialog } from '@/components/ui/Dialog'
import { MotionProvider } from '@/components/ui/MotionPrimitives'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { useCart } from '@/stores/cart'
import { Brand } from './Brand'
import { RouteFocus } from './RouteFocus'
import { RouteLoading } from '@/app/router/RouteLoading'
import { MobileStoreNav } from './MobileStoreNav'
import '@/styles/mobile-shell.css'

export function PublicLayout() {
  const { t } = useTranslation('common')
  const { session, signOut } = useAuth()
  const navigate = useNavigate()
  const { pathname, key } = useLocation()
  const [menuKey, setMenuKey] = useState<string | null>(null)
  const [keyboard, setKeyboard] = useState(false)
  const count = useCart(state => state.lines.reduce((total, line) => total + line.quantity, 0))
  const customer = session?.user.roles.includes('Customer') ?? false
  const operator = session?.user.roles.includes('Operator') ?? false
  const dock = pathname === '/' || pathname === '/catalog' || pathname === '/cart' || pathname.startsWith('/orders')
  const closeMenu = () => setMenuKey(null)
  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const update = () => setKeyboard(viewport.scale === 1 && window.innerHeight - viewport.height > 120)
    viewport.addEventListener('resize', update)
    window.addEventListener('resize', update)
    return () => {
      viewport.removeEventListener('resize', update)
      window.removeEventListener('resize', update)
    }
  }, [])
  function leaveAccount() {
    closeMenu()
    signOut()
    void navigate('/catalog')
  }
  return (
    <MotionProvider>
      <div className={dock ? 'public-shell with-mobile-dock' : 'public-shell'} data-keyboard={keyboard || undefined}>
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
                  onClick={leaveAccount}
                >
                  <LogOut size={20} aria-hidden="true" />
                </button>
              ) : (
                <Link to="/login" className="button secondary login-link" data-testid="nav-login">
                  <UserRound size={16} aria-hidden="true" /><span>{t('nav.signIn')}</span>
                </Link>
              )}
            </div>
            <div className="mobile-header-actions">
              {!dock && (
                <NavLink className="icon-button cart-nav" aria-label={t('nav.cartWithCount', { count })} to="/cart">
                  <ShoppingBag size={19} aria-hidden="true" />{count > 0 && <span aria-hidden="true" data-count={count} />}
                </NavLink>
              )}
              <button className="icon-button" type="button" aria-label={t('nav.openMenu')} aria-haspopup="dialog"
                onClick={event => {
                  event.currentTarget.focus({ preventScroll: true })
                  setMenuKey(key)
                }}>
                <Menu size={21} aria-hidden="true" />
              </button>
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
        {dock && <MobileStoreNav count={count} customer={customer} onAccount={() => setMenuKey(key)} />}
        {menuKey === key && (
          <Dialog title={t('nav.account')} onClose={closeMenu} mobileSheet>
            <nav className="mobile-menu-links" aria-label={t('nav.storefrontMenu')}>
              <NavLink to="/" end onClick={closeMenu}>{t('nav.mobileHome')}</NavLink>
              <NavLink to="/catalog" onClick={closeMenu}>{t('nav.catalog')}</NavLink>
              <NavLink to="/cart" onClick={closeMenu}>{t('nav.cartWithCount', { count })}</NavLink>
              {customer && <NavLink to="/orders" onClick={closeMenu}>{t('nav.orders')}</NavLink>}
              {operator && <NavLink to="/ops/sagas" onClick={closeMenu}>{t('nav.operatorConsole')}</NavLink>}
              {session ? (
                <button onClick={leaveAccount} type="button"><LogOut size={18} aria-hidden="true" />{t('nav.signOut')}</button>
              ) : (
                <>
                  <NavLink to="/login" onClick={closeMenu}>{t('nav.signIn')}</NavLink>
                  <NavLink to="/register" onClick={closeMenu}>{t('auth.createAccount')}</NavLink>
                </>
              )}
            </nav>
            <div className="mobile-menu-language"><LanguageSwitcher /></div>
          </Dialog>
        )}
      </div>
    </MotionProvider>
  )
}
