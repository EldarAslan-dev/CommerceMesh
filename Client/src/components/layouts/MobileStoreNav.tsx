import { House, LayoutGrid, ReceiptText, ShoppingBag, UserRound } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { NavLink } from 'react-router-dom'

export function MobileStoreNav({ count, customer, onAccount }: {
  count: number
  customer: boolean
  onAccount: () => void
}) {
  const { t } = useTranslation('common')
  return (
    <nav aria-label={t('nav.storefrontMenu')} className="mobile-dock">
      <NavLink to="/" end><House size={19} aria-hidden="true" /><span>{t('nav.mobileHome')}</span></NavLink>
      <NavLink to="/catalog"><LayoutGrid size={19} aria-hidden="true" /><span>{t('nav.catalog')}</span></NavLink>
      <NavLink to="/cart" aria-label={t('nav.cartWithCount', { count })}>
        <ShoppingBag size={19} aria-hidden="true" />
        <span>{t('nav.mobileCart')}</span>
        {count > 0 && <span className="mobile-dock-count" aria-hidden="true" data-count={count > 99 ? '99+' : count} />}
      </NavLink>
      {customer && <NavLink to="/orders"><ReceiptText size={19} aria-hidden="true" /><span>{t('nav.mobileOrders')}</span></NavLink>}
      <button type="button" aria-haspopup="dialog" onClick={event => {
        event.currentTarget.focus({ preventScroll: true })
        onAccount()
      }}>
        <UserRound size={19} aria-hidden="true" /><span>{t('nav.account')}</span>
      </button>
    </nav>
  )
}
