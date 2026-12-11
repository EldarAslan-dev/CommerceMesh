import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '@/features/auth/hooks/useAuth'
import type { Role } from '@/types/auth'

export function RoleRoute({ role }: { role: Role }) {
  const { session } = useAuth()
  return session?.user.roles.includes(role) ? <Outlet /> : <Navigate replace to="/403" />
}
