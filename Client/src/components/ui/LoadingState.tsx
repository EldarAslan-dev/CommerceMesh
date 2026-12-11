import { useTranslation } from 'react-i18next'

export function LoadingState() {
  const { t } = useTranslation('common')
  return (
    <div className="state-box loading-state" role="status">
      <span>{t('states.loading')}</span>
      <i aria-hidden="true" />
      <i aria-hidden="true" />
      <i aria-hidden="true" />
    </div>
  )
}
