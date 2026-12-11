import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'

export function RouteErrorPage() {
  const { t } = useTranslation('common')
  return (
    <main className="public-main">
      <section className="state-box access-page" data-testid="route-error-page">
        <h1>{t('states.routeErrorTitle')}</h1>
        <p>{t('states.routeErrorBody')}</p>
        <div className="form-actions">
          <Button onClick={() => window.location.reload()}>{t('actions.reload')}</Button>
          <Link className="button secondary" to="/catalog">{t('actions.backToCatalog')}</Link>
        </div>
      </section>
    </main>
  )
}
