import { TriangleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { ApiError, errorMessage } from '@/lib/errors'
import { Button } from './Button'

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useTranslation('common')
  const problem = error instanceof ApiError ? error : null
  const retryAt = problem?.retryAt
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!retryAt) return
    const timer = window.setTimeout(() => setNow(Date.now()), Math.max(0, retryAt - Date.now()))
    return () => window.clearTimeout(timer)
  }, [retryAt])
  return (
    <div className="state-box error-state" role="alert">
      <TriangleAlert aria-hidden="true" />
      <p>{errorMessage(error)}</p>
      {problem?.traceId && (
        <small>{t('states.traceId')} <code>{problem.traceId}</code></small>
      )}
      {problem?.status === 403 ? (
        <Link className="button secondary" to="/403">{t('actions.viewPermissionInfo')}</Link>
      ) : onRetry && (
        <Button variant="secondary" onClick={onRetry} disabled={Boolean(retryAt && now < retryAt)}>
          {t('actions.retry')}
        </Button>
      )}
    </div>
  )
}
