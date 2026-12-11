import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowRight, Eye, EyeOff, ShieldCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { roleHome, safeReturnTo } from '@/constants/routes'
import { ApiError, errorMessage } from '@/lib/errors'
import { authenticate } from '../api/auth'
import { useAuth } from '../hooks/useAuth'
import { buildAuthSchemas } from '../schemas/credentials'

export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const { t, i18n } = useTranslation('common')
  const signup = mode === 'register'
  const [params] = useSearchParams()
  const returnTo = safeReturnTo(params.get('returnTo'))
  const navigate = useNavigate()
  const { session, signIn } = useAuth()
  const attempt = useRef<AbortController | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [visible, setVisible] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const schema = useMemo(() => {
    const schemas = buildAuthSchemas()
    return signup ? schemas.registration : schemas.credentials
    // Re-evaluate schema messages when locale changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signup, i18n.language])

  const { register, handleSubmit, setError: setFieldError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '', fullName: '' },
  })
  useEffect(() => () => attempt.current?.abort(), [])
  useEffect(() => {
    if (!(error instanceof ApiError) || !error.retryAt || error.retryAt <= Date.now()) return
    const timer = window.setTimeout(() => setBlocked(false), error.retryAt - Date.now())
    return () => window.clearTimeout(timer)
  }, [error])

  if (session) return <Navigate to={returnTo ?? roleHome(session.user.roles[0])} replace />

  return (
    <div className="auth-layout">
      <div className="auth-identity">
        <div>
          <img src="/brand/mark.svg" alt="" width="56" height="56" decoding="async" />
          <h2>CommerceMesh</h2>
          <p>{signup ? t('auth.identitySignup') : t('auth.identityLogin')}</p>
        </div>
        <div className="auth-identity-note">
          <ShieldCheck size={15} aria-hidden="true" style={{ display: 'inline', verticalAlign: 'text-bottom', marginInlineEnd: 6 }} />
          {t('auth.sessionNote')}
        </div>
      </div>
      <section className="auth-card">
        <h1 data-testid={signup ? 'register-heading' : 'login-heading'}>
          {signup ? t('auth.createAccount') : t('auth.signInTitle')}
        </h1>
        <form
          noValidate
          className="form-stack"
          onSubmit={handleSubmit(async values => {
            if (attempt.current || blocked) return
            const controller = new AbortController()
            attempt.current = controller
            setError(null)
            try {
              const result = await authenticate(mode, values, controller.signal)
              signIn(result)
              await navigate(returnTo ?? roleHome(result.user.roles[0]), { replace: true })
            } catch (failure) {
              if (controller.signal.aborted) return
              setError(failure)
              if (failure instanceof ApiError) {
                setBlocked(Boolean(failure.retryAt && failure.retryAt > Date.now()))
                const fields = Object.keys(failure.fields ?? {}).map(key => key.toLowerCase())
                if (fields.some(key => key.endsWith('email'))) setFieldError('email', { message: t('auth.validation.checkEmail') })
                if (fields.some(key => key.endsWith('password'))) setFieldError('password', { message: t('auth.validation.checkPassword') })
                if (fields.some(key => key.endsWith('fullname'))) setFieldError('fullName', { message: t('auth.validation.checkFullName') })
                if (signup && failure.status === 409) setFieldError('email', { message: t('auth.validation.duplicateEmail') })
              }
            } finally {
              attempt.current = null
            }
          })}
        >
          {signup && (
            <Input
              label={t('auth.fullName')}
              autoComplete="name"
              autoCapitalize="words"
              data-testid="auth-fullname"
              error={errors.fullName?.message}
              {...register('fullName')}
            />
          )}
          <Input
            label={t('auth.email')}
            type="email"
            autoComplete={signup ? 'email' : 'username'}
            autoCapitalize="none"
            spellCheck={false}
            data-testid="auth-email"
            error={errors.email?.message}
            {...register('email')}
          />
          <div className="password-field">
            <Input
              label={t('auth.password')}
              type={visible ? 'text' : 'password'}
              autoComplete={signup ? 'new-password' : 'current-password'}
              autoCapitalize="none"
              spellCheck={false}
              data-testid="auth-password"
              hint={signup ? t('auth.passwordHint') : undefined}
              error={errors.password?.message}
              {...register('password')}
            />
            <button
              className="icon-button"
              aria-label={visible ? t('auth.hidePassword') : t('auth.showPassword')}
              type="button"
              onClick={() => setVisible(!visible)}
            >
              {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
            </button>
          </div>
          {error !== null && (
            <p className="field-error" role="alert">
              {errorMessage(error)}
              {error instanceof ApiError && error.traceId && <small> · {error.traceId}</small>}
            </p>
          )}
          <Button type="submit" disabled={isSubmitting || blocked} data-testid="auth-submit">
            {isSubmitting ? t('actions.submitting') : signup ? t('auth.registerSubmit') : t('auth.loginSubmit')}
            <ArrowRight size={18} aria-hidden="true" />
          </Button>
        </form>
        <p>
          {signup ? t('auth.haveAccount') : t('auth.noAccount')}{' '}
          <Link
            to={{
              pathname: signup ? '/login' : '/register',
              search: returnTo ? new URLSearchParams({ returnTo }).toString() : '',
            }}
          >
            {signup ? t('auth.goLogin') : t('auth.goRegister')}
          </Link>
        </p>
      </section>
    </div>
  )
}
