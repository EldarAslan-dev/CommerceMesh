import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/features/auth/hooks/useAuth'

export function ProtectedRoute() {
  const { session } = useAuth()
  const { pathname, search, hash } = useLocation()
  const query = new URLSearchParams({ returnTo: pathname + search + hash })
  return session ? <Outlet /> : <Navigate replace to={`/login?${query}`} />
}
