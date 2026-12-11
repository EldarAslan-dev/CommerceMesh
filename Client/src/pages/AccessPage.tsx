import { Link } from 'react-router-dom'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { roleHome } from '@/constants/routes'
import { EmptyState } from '@/components/ui/EmptyState'

export function AccessPage({ forbidden = false }: { forbidden?: boolean }) {
  const { session } = useAuth()
  const title = forbidden ? 'Giriş məhdudlaşdırılıb' : 'Səhifə tapılmadı'
  return <div className="access-page">
    <h1>{title}</h1>
    <EmptyState title={forbidden ? '403 · İcazə yoxdur' : '404 · Ünvan mövcud deyil'}>
      <Link className="button primary" to={roleHome(session?.user.roles[0])}>Əsas səhifəyə qayıt</Link>
    </EmptyState>
  </div>
}
