import { Activity, Boxes, ChevronsUpDown, GitBranch, Layers3, LogOut, Menu, ScrollText } from 'lucide-react'
import { Suspense, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { Dialog } from '@/components/ui/Dialog'
import { Brand } from './Brand'
import { RouteFocus } from './RouteFocus'
import { RouteLoading } from '@/app/router/RouteLoading'
import '@/styles/operator-layout.css'

const items = [
  { to: '/ops/sagas', text: 'Saga axınları', icon: GitBranch },
  { to: '/ops/events', text: 'Hadisələr', icon: ScrollText },
  { to: '/ops/services', text: 'Xidmətlər', icon: Activity },
  { to: '/ops/catalog', text: 'Kataloq', icon: Layers3 },
  { to: '/ops/inventory', text: 'Stok', icon: Boxes },
]

function OpsNav({ onNavigate }: { onNavigate?: () => void }) {
  return <nav aria-label="Operator menyusu" className="ops-nav">
    {items.map(({ to, text, icon: Icon }) => <NavLink key={to} to={to} onClick={onNavigate} title={text}>
      <Icon size={19} aria-hidden="true" />{text}
    </NavLink>)}
  </nav>
}

export function AppLayout() {
  const [drawer, setDrawer] = useState(false)
  const [compact, setCompact] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const { signOut } = useAuth()
  const section = items.find(item => location.pathname.startsWith(item.to))
  return <div className={`ops-shell ${compact ? 'compact' : ''}`}>
    <RouteFocus />
    <a href="#main-content" className="skip-link">Əsas məzmuna keç</a>
    <aside className="ops-sidebar">
      <Brand to="/ops/sagas" />
      <div className="sidebar-title"><span>İdarəetmə</span><button className="icon-button collapse-sidebar" type="button"
        aria-pressed={compact} aria-label={compact ? 'Menyunu genişləndir' : 'Menyunu yığ'}
        onClick={() => setCompact(value => !value)}><ChevronsUpDown size={17} /></button></div>
      <OpsNav />
      <Link className="ops-store-link" to="/catalog">Mağazaya keç</Link>
    </aside>
    <div className="ops-workspace">
      <header className="ops-topbar">
        <button type="button" className="icon-button drawer-button" aria-label="Menyunu aç"
          onClick={() => setDrawer(true)}><Menu size={20} /></button>
        <span className="ops-breadcrumb">İdarəetmə <b aria-hidden="true">/</b> {section?.text}</span>
        <span className="operator-tag">Operator</span>
        <button type="button" className="icon-button" aria-label="Çıxış" onClick={() => {
          signOut()
          void navigate('/login')
        }}><LogOut size={19} /></button>
      </header>
      <main id="main-content" tabIndex={-1} className="ops-main">
        <Suspense fallback={<RouteLoading />}><Outlet /></Suspense>
      </main>
    </div>
    {drawer && <Dialog title="İdarəetmə" onClose={() => setDrawer(false)}>
      <OpsNav onNavigate={() => setDrawer(false)} />
      <Link className="ops-store-link" to="/catalog" onClick={() => setDrawer(false)}>Mağazaya keç</Link>
    </Dialog>}
  </div>
}
