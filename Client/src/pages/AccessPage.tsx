import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { roleHome } from '@/constants/routes'
import { EmptyState } from '@/components/ui/EmptyState'

export function AccessPage({ forbidden = false }: { forbidden?: boolean }) {
  const { t } = useTranslation('common')
  const { session } = useAuth()
  return (
    <div className="access-page" data-testid={forbidden ? 'forbidden-page' : 'not-found-page'}>
      <h1>{forbidden ? t('states.forbiddenTitle') : t('states.notFoundTitle')}</h1>
      <EmptyState
        title={forbidden ? t('states.forbiddenCode') : t('states.notFoundCode')}
        description={forbidden ? t('states.forbiddenBody') : t('states.notFoundBody')}
      >
        <Link className="button primary" to={roleHome(session?.user.roles[0])}>{t('actions.backHome')}</Link>
      </EmptyState>
    </div>
  )
}
