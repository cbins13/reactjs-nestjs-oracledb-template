import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { ProtectedRoute } from './ProtectedRoute'

type RoleRouteProps = {
  role: string
  children: ReactNode
}

export function RoleRoute({ role, children }: RoleRouteProps) {
  const { hasRole } = useAuth()

  return (
    <ProtectedRoute>
      {hasRole(role) ? children : <Navigate to="/test" replace />}
    </ProtectedRoute>
  )
}
