import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowRight, Eye, EyeOff } from 'lucide-react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { roleHome, safeReturnTo } from '@/constants/routes'
import { ApiError, errorMessage } from '@/lib/errors'
import { authenticate } from '../api/auth'
import { useAuth } from '../hooks/useAuth'
import { credentials, registration } from '../schemas/credentials'

export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const signup = mode === 'register'
  const [params] = useSearchParams()
  const returnTo = safeReturnTo(params.get('returnTo'))
  const navigate = useNavigate()
  const { session, signIn } = useAuth()
  const attempt = useRef<AbortController | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [visible, setVisible] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const { register, handleSubmit, setError: setFieldError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(signup ? registration : credentials),
    defaultValues: { email: '', password: '', fullName: '' },
  })
  useEffect(() => () => attempt.current?.abort(), [])
  useEffect(() => {
    if (!(error instanceof ApiError) || !error.retryAt || error.retryAt <= Date.now()) return
    const timer = window.setTimeout(() => setBlocked(false), error.retryAt - Date.now())
    return () => window.clearTimeout(timer)
  }, [error])

  if (session) return <Navigate to={returnTo ?? roleHome(session.user.roles[0])} replace />

  return <div className="auth-layout">
    <div className="auth-identity">
      <img src="/brand/mark.svg" alt="" width="56" height="56" />
      <h2>CommerceMesh</h2>
      <p>{signup ? 'Məhsulları seçin və sifarişlərinizi bir yerdən izləyin.' :
        'Alış-verişə davam edin və sifarişlərinizin vəziyyətini izləyin.'}</p>
    </div>
    <section className="auth-card">
      <h1>{signup ? 'Hesab yaradın' : 'Hesaba daxil olun'}</h1>
      <form noValidate className="form-stack" onSubmit={handleSubmit(async values => {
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
            if (fields.some(key => key.endsWith('email'))) setFieldError('email', { message: 'E-poçt ünvanını yoxlayın.' })
            if (fields.some(key => key.endsWith('password'))) setFieldError('password', { message: 'Parol qaydalarını yoxlayın.' })
            if (fields.some(key => key.endsWith('fullname'))) setFieldError('fullName', { message: 'Ad və soyadı yoxlayın.' })
            if (signup && failure.status === 409) setFieldError('email', { message: 'Bu ünvanla hesab yaratmaq mümkün olmadı.' })
          }
        } finally {
          attempt.current = null
        }
      })}>
        {signup && <Input label="Ad və soyad" autoComplete="name" error={errors.fullName?.message} {...register('fullName')} />}
        <Input label="E-poçt" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <div className="password-field">
          <Input label="Parol" type={visible ? 'text' : 'password'} autoComplete={signup ? 'new-password' : 'current-password'}
            hint={signup ? 'Ən azı 12 simvol.' : undefined} error={errors.password?.message} {...register('password')} />
          <button className="icon-button" aria-label={visible ? 'Parolu gizlət' : 'Parolu göstər'}
            type="button" onClick={() => setVisible(!visible)}>{visible ? <EyeOff /> : <Eye />}</button>
        </div>
        {error !== null && <p className="field-error" role="alert">{errorMessage(error)}
          {error instanceof ApiError && error.traceId && <small> · {error.traceId}</small>}</p>}
        <Button type="submit" disabled={isSubmitting || blocked}>
          {isSubmitting ? 'Göndərilir…' : signup ? 'Qeydiyyatdan keç' : 'Daxil ol'} <ArrowRight size={18} />
        </Button>
      </form>
      <p>{signup ? 'Hesabınız var?' : 'Hesabınız yoxdur?'}{' '}
        <Link to={{ pathname: signup ? '/login' : '/register', search: returnTo
          ? new URLSearchParams({ returnTo }).toString() : '' }}>{signup ? 'Daxil olun' : 'Qeydiyyatdan keçin'}</Link>
      </p>
    </section>
  </div>
}
