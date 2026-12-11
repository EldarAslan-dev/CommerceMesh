import { Activity, Boxes, ChevronsUpDown, GitBranch, Layers3, LogOut, Menu, ScrollText } from 'lucide-react'
import { Suspense, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher'
import { Dialog } from '@/components/ui/Dialog'
import { MotionProvider } from '@/components/ui/MotionPrimitives'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { ensureOperatorNamespace } from '@/i18n/config'
import { Brand } from './Brand'
import { RouteFocus } from './RouteFocus'
import { RouteLoading } from '@/app/router/RouteLoading'
import '@/styles/operator-layout.css'

const navItems = [
  { to: '/ops/sagas', key: 'shell.sagas', icon: GitBranch },
  { to: '/ops/events', key: 'shell.events', icon: ScrollText },
  { to: '/ops/services', key: 'shell.services', icon: Activity },
  { to: '/ops/catalog', key: 'shell.catalog', icon: Layers3 },
  { to: '/ops/inventory', key: 'shell.inventory', icon: Boxes },
] as const

function OpsNav({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useTranslation('operator')
  return (
    <nav aria-label={t('shell.navAria')} className="ops-nav">
      {navItems.map(({ to, key, icon: Icon }) => {
        const label = t(key)
        return (
          <NavLink key={to} to={to} onClick={onNavigate} title={label}>
            <Icon size={18} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        )
      })}
    </nav>
  )
}

export function AppLayout() {
  const { t, i18n } = useTranslation(['operator', 'common'])
  const [ready, setReady] = useState(() => i18n.hasResourceBundle(i18n.language === 'az' ? 'az' : 'en', 'operator'))
  const [drawer, setDrawer] = useState(false)
  const [compact, setCompact] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const { signOut } = useAuth()

  useEffect(() => {
    let active = true
    void ensureOperatorNamespace().then(() => {
      if (active) setReady(true)
    })
    return () => { active = false }
  }, [i18n.language])

  const section = navItems.find(item => location.pathname.startsWith(item.to))

  return (
    <MotionProvider>
      <div className={`ops-shell ${compact ? 'compact' : ''}`}>
        <RouteFocus />
        <a href="#main-content" className="skip-link">{t('common:nav.skipToMain')}</a>
        <aside className="ops-sidebar">
          <Brand to="/ops/sagas" />
          <div className="sidebar-title">
            <span>{t('operator:shell.sectionTitle')}</span>
            <button
              className="icon-button collapse-sidebar"
              type="button"
              aria-pressed={compact}
              aria-label={compact ? t('operator:shell.expandMenu') : t('operator:shell.collapseMenu')}
              onClick={() => setCompact(value => !value)}
            >
              <ChevronsUpDown size={17} aria-hidden="true" />
            </button>
          </div>
          {ready && <OpsNav />}
          <Link className="ops-store-link" to="/">{t('operator:shell.backToStorefront')}</Link>
        </aside>
        <div className="ops-workspace">
          <header className="ops-topbar">
            <button
              type="button"
              className="icon-button drawer-button"
              aria-label={t('common:nav.openMenu')}
              aria-haspopup="dialog"
              data-testid="ops-drawer-open"
              onClick={event => {
                event.currentTarget.focus({ preventScroll: true })
                setDrawer(true)
              }}
            >
              <Menu size={20} aria-hidden="true" />
            </button>
            <span className="ops-breadcrumb">
              <span className="ops-breadcrumb-root">{t('operator:shell.sectionTitle')} <b aria-hidden="true">/</b> </span>
              {section ? t(`operator:${section.key}`) : ''}
            </span>
            <LanguageSwitcher />
            <span className="operator-tag">{t('operator:shell.roleTag')}</span>
            <button
              type="button"
              className="icon-button"
              aria-label={t('common:nav.signOut')}
              data-testid="ops-signout"
              onClick={() => {
                signOut()
                void navigate('/login')
              }}
            >
              <LogOut size={19} aria-hidden="true" />
            </button>
          </header>
          <main id="main-content" tabIndex={-1} className="ops-main">
            {ready ? <Suspense fallback={<RouteLoading />}><Outlet /></Suspense> : <RouteLoading />}
          </main>
        </div>
        {drawer && (
          <Dialog title={t('operator:shell.sectionTitle')} onClose={() => setDrawer(false)} mobileSheet>
            <OpsNav onNavigate={() => setDrawer(false)} />
            <Link className="ops-store-link" to="/" onClick={() => setDrawer(false)}>
              {t('operator:shell.backToStorefront')}
            </Link>
          </Dialog>
        )}
      </div>
    </MotionProvider>
  )
}
