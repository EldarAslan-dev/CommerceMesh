import { LogOut, ShoppingBag, UserRound } from 'lucide-react'
import { Suspense } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { useCart } from '@/stores/cart'
import { Brand } from './Brand'
import { RouteFocus } from './RouteFocus'
import { RouteLoading } from '@/app/router/RouteLoading'

export function PublicLayout() {
  const { session, signOut } = useAuth()
  const navigate = useNavigate()
  const count = useCart(state => state.lines.reduce((total, line) => total + line.quantity, 0))
  return <div className="public-shell">
    <RouteFocus />
    <a href="#main-content" className="skip-link">Əsas məzmuna keç</a>
    <header className="public-header"><div className="public-bar">
      <Brand />
      <nav aria-label="Mağaza menyusu" className="public-nav">
        <NavLink to="/catalog">Kataloq</NavLink>
        {session?.user.roles.includes('Customer') && <NavLink to="/orders">Sifarişlərim</NavLink>}
        {session?.user.roles.includes('Operator') && <Link to="/ops/sagas">İdarəetmə</Link>}
      </nav>
      <div className="header-actions">
        <NavLink className="icon-button cart-nav" aria-label={`Səbət (${count})`} to="/cart">
          <ShoppingBag size={20} aria-hidden="true" />{count > 0 && <span aria-hidden="true" data-count={count} />}
        </NavLink>
        {session ? <button type="button" className="icon-button" aria-label="Çıxış" onClick={() => {
          signOut()
          void navigate('/catalog')
        }}><LogOut size={20} /></button> : <Link to="/login" className="button secondary login-link">
          <UserRound size={16} aria-hidden="true" /><span>Daxil ol</span></Link>}
      </div>
    </div></header>
    <main id="main-content" tabIndex={-1} className="public-main">
      <Suspense fallback={<RouteLoading />}><Outlet /></Suspense>
    </main>
    <footer className="public-footer"><div>
      <Brand /><span>Paylanmış ticarət platforması</span><Link to="/catalog">Kataloq</Link>
    </div></footer>
  </div>
}
